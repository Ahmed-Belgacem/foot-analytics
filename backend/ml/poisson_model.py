"""Poisson goal model for EPL 1X2 predictions (goals-based).

Estimates per-team attack/defence strengths by maximum-likelihood with a
Ridge (L2) penalty on attack/defence, then derives 1X2 and O/U probabilities.

Model (Dixon-Coles style):
  log(lambda_home) = mu + att[home] - def[away] + home_adv
  log(lambda_away) = mu + att[away] - def[home] - home_adv

With ``dc=True`` the low-score correlation parameter rho is estimated alongside
att/def (Dixon & Coles 1997); it multiplies the joint Poisson probability for the
(0,0),(1,0),(0,1),(1,1) cells:

  tau(0,0) = 1 - lambda*mu*rho
  tau(1,0) = 1 + mu*rho
  tau(0,1) = 1 + lambda*rho
  tau(1,1) = 1 - rho

Fit via scipy minimize on the negative Poisson log-likelihood + L2 penalty.
"""

import numpy as np
import pandas as pd
import scipy.optimize as opt


def poisson_pmf(lam: float, max_goals: int) -> np.ndarray:
    from math import exp, factorial
    lam = max(lam, 1e-9)
    return np.array([exp(-lam) * (lam**k) / factorial(k) for k in range(max_goals + 1)])


def _dc_tau(x, y, lh, la, rho):
    """Dixon-Coles low-score adjustment factor for cells 0-0,1-0,0-1,1-1."""
    if (x, y) == (0, 0):
        return 1.0 - lh * la * rho
    if (x, y) == (1, 0):
        return 1.0 + la * rho
    if (x, y) == (0, 1):
        return 1.0 + lh * rho
    if (x, y) == (1, 1):
        return 1.0 - rho
    return 1.0


class PoissonModel:
    def __init__(self, reg: float = 0.5, dc: bool = False, shrink_games: float = 12.0):
        self.reg = reg
        self.dc = dc
        self.shrink_games = shrink_games
        self.rho_ = 0.0
        self.teams_: list[str] = []

    def fit(self, df: pd.DataFrame, weights: np.ndarray | None = None):
        self.teams_ = sorted(set(df["home_team"]) | set(df["away_team"]))
        idx = {t: i for i, t in enumerate(self.teams_)}
        n = len(self.teams_)

        # Handle degenerate case: no training data.
        if n == 0:
            self.base_ = 0.0
            self.home_adv_ = 0.0
            self.att_ = np.zeros(1)
            self.deff_ = np.zeros(1)
            self.idx_ = {}
            self.att_neutral_ = 0.0
            self.deff_neutral_ = 0.0
            self.rho_ = 0.0
            return

        home_i = df["home_team"].map(idx).to_numpy()
        away_i = df["away_team"].map(idx).to_numpy()
        yh = df["home_goals"].to_numpy().astype(float)
        ya = df["away_goals"].to_numpy().astype(float)

        if weights is None:
            w_raw = np.ones(len(df))
        else:
            w_raw = np.asarray(weights, dtype=float)
        # Normalize to preserve effective sample size. Keep the raw weights too:
        # the per-team shrinkage below must use real effective games, not the
        # inflated weights (recent matches are up-weighted ~10-35x here).
        w = w_raw / w_raw.sum() * len(df)

        mu_est = (yh.mean() + ya.mean()) / 2.0
        self.base_ = np.log(mu_est + 1e-6)
        home_adv_est = 0.5 * (np.log(yh.mean() + 1e-6) - np.log(ya.mean() + 1e-6))

        # Parameters: att[0..n), def[0..n), home_adv, then we fix mean-att=0.
        # To keep identified, tie att[-1]=0 and def[-1]=0, reduce dimension.
        k = n - 1  # free attack/defence entries
        n_rho = 1 if self.dc else 0

        def nll(params):
            att_free = params[:k]
            deff_free = params[k:2 * k]
            home_adv = params[2 * k]
            rho = params[2 * k + 1] if self.dc else None
            att = np.concatenate([att_free, [0.0]])
            deff = np.concatenate([deff_free, [0.0]])

            lh = np.exp(self.base_ + att[home_i] - deff[away_i] + home_adv)
            la = np.exp(self.base_ + att[away_i] - deff[home_i] - home_adv)
            lh = np.clip(lh, 1e-9, None)
            la = np.clip(la, 1e-9, None)

            # weighted negative log-likelihood + L2 penalty on att/def
            nll_ = -(w * (yh * np.log(lh) + ya * np.log(la) - lh - la)).sum()
            if self.dc and rho is not None:
                # add the Dixon-Coles tau correction for the four low-score cells
                dc_adj = np.zeros(len(yh))
                for xi, yi, lhi, lai in zip(range(len(yh)), range(len(ya)), lh, la):
                    dc_adj[xi] = _dc_tau(int(yh[xi]), int(ya[xi]), lhi, lai, rho)
                dc_adj = np.maximum(dc_adj, 1e-9)
                nll_ = nll_ - (w * np.log(dc_adj)).sum()
            penalty = self.reg * (np.sum(att ** 2) + np.sum(deff ** 2))
            return nll_ + penalty

        x0 = np.zeros(2 * k + 1 + n_rho)
        x0[2 * k] = home_adv_est

        res = opt.minimize(nll, x0, method="L-BFGS-B", options={"maxiter": 30000, "maxfun": 50000})

        if not res.success:
            print(f"  [warn] fit did not converge: {res.message}")

        att_free = res.x[:k]
        deff_free = res.x[k:2 * k]
        att = np.concatenate([att_free, [0.0]])
        deff = np.concatenate([deff_free, [0.0]])

        # Empirical-Bayes shrinkage toward league average for low-sample teams.
        # A 3-game promoted side otherwise gets an absurd attack/defence from a
        # handful of results. 1-exp(-W/K) is ~0 for tiny W and ~1 once a team has
        # a real sample, so established teams are left almost untouched.
        w_team = np.zeros(n)
        np.add.at(w_team, home_i, w_raw)
        np.add.at(w_team, away_i, w_raw)
        shrink = 1.0 - np.exp(-w_team / self.shrink_games)
        self.att_ = att * shrink
        self.deff_ = deff * shrink
        self.home_adv_ = res.x[2 * k]
        self.rho_ = res.x[2 * k + 1] if self.dc else 0.0
        self.idx_ = idx

    def expected_goals(self, home: str, away: str) -> tuple[float, float]:
        # Unseen teams (e.g. newly promoted) get neutral strength (0), which
        # equals league-average attack/defence.
        attacker_home = self.att_[self.idx_[home]] if home in self.idx_ else 0.0
        def_away = self.deff_[self.idx_[away]] if away in self.idx_ else 0.0
        attacker_away = self.att_[self.idx_[away]] if away in self.idx_ else 0.0
        def_home = self.deff_[self.idx_[home]] if home in self.idx_ else 0.0
        lh = np.exp(self.base_ + attacker_home - def_away + self.home_adv_)
        la = np.exp(self.base_ + attacker_away - def_home - self.home_adv_)
        # Guardrail against pathological estimates after strong shrinkage.
        lh = float(np.clip(lh, 0.2, 4.5))
        la = float(np.clip(la, 0.2, 4.5))
        return lh, la

    def _joint(self, a: int, b: int, lh: float, la: float, ph, pa) -> float:
        p = ph[a] * pa[b]
        if self.dc:
            p *= _dc_tau(a, b, lh, la, self.rho_)
        return p

    def predict_proba(self, home: str, away: str, max_goals: int = 12) -> dict:
        lh, la = self.expected_goals(home, away)
        ph = poisson_pmf(lh, max_goals)
        pa = poisson_pmf(la, max_goals)

        p_home = p_draw = p_away = p_over = 0.0
        for a in range(max_goals + 1):
            for b in range(max_goals + 1):
                p = self._joint(a, b, lh, la, ph, pa)
                if a > b:
                    p_home += p
                elif a == b:
                    p_draw += p
                else:
                    p_away += p
                if a + b > 2.5:
                    p_over += p

        total = p_home + p_draw + p_away
        return {
            "home_win": p_home / total,
            "draw": p_draw / total,
            "away_win": p_away / total,
            "over_2_5": p_over,
            "under_2_5": 1.0 - p_over,
            "expected_home_goals": lh,
            "expected_away_goals": la,
        }
