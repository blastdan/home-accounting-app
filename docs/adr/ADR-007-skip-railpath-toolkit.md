# ADR-007: Skip @railpath/finance-toolkit

**Status:** Accepted  
**Date:** 2026-04-26

## Context

The `@railpath/finance-toolkit` npm package was proposed as a potential finance utility library.

## Investigation

Package contents inspected via `npm pack --dry-run` and `npm info` README:

- Portfolio performance metrics: Sharpe ratio, Sortino, CAGR, VaR, Expected Shortfall, Maximum Drawdown
- Technical indicators: SMA, EMA, MACD, RSI, Stochastic Oscillator, Bollinger Bands, ATR
- Machine learning: Hidden Markov Model for market regime detection (bullish/bearish/neutral states)
- Volatility: EWMA, Parkinson, Garman-Klass

## Decision

**Do not use `@railpath/finance-toolkit`.**

## Rationale

This library is a quantitative trading and portfolio analytics toolkit. It has **zero features relevant to double-entry bookkeeping**:
- No Chart of Accounts
- No journal entry or posting model
- No trial balance, balance sheet, or income statement
- No account reconciliation
- No bill scheduling

The relevant finance library for this project is **`dinero.js@2`** (monetary arithmetic with integer precision).

All double-entry domain logic is implemented directly in `src/domain/` — no third-party bookkeeping library exists in the npm ecosystem that matches this project's specific requirements (Canadian household accounting, GAS parity).

## Consequences

None. The library is not added to the project.
