import assert from 'node:assert/strict';
import { test } from 'node:test';

import { type FixedBudgetAprInput, fixedBudgetAprAfterDelegation } from './fixedBudgetApr';

const M = 1_000_000;

const base: FixedBudgetAprInput = {
  operatorTargetApr: 0.2,
  delegatorTargetApr: 0.05,
  fixedBudgetPerYear: 36 * M,
  totalBond: 121.8 * M,
  totalDelegation: 222.2 * M,
  delegationChange: 0,
  bond: 100_000,
  trafficWeight: 0.001,
  liveness: 1,
  dTenure: 1,
};

function assertClose(actual: number, expected: number) {
  assert.ok(Math.abs(actual - expected) < 1e-12, `${actual} != ${expected}`);
}

test('pays the full target APR when the budget covers the cost', () => {
  const apr = fixedBudgetAprAfterDelegation(base);

  assertClose(apr.workerApr, 0.2);
  assertClose(apr.stakerApr, 0.05);
});

test('a large delegation does not drop the delegator APR to zero', () => {
  const apr = fixedBudgetAprAfterDelegation({ ...base, delegationChange: 20 * M });
  const budgetFactor = (36 * M) / (0.2 * 121.8 * M + 0.05 * 242.2 * M);

  assert.ok(budgetFactor < 1);
  assertClose(apr.workerApr, 0.2 * budgetFactor);
  assertClose(apr.stakerApr, 0.05 * budgetFactor);
});

test('an undelegation lowers the cost and never makes the total delegation negative', () => {
  const overBudget = { ...base, totalDelegation: 300 * M };

  const after = fixedBudgetAprAfterDelegation({ ...overBudget, delegationChange: -100 * M });
  assertClose(after.stakerApr, 0.05);

  const all = fixedBudgetAprAfterDelegation({ ...overBudget, delegationChange: -400 * M });
  assertClose(all.stakerApr, 0.05);
});

test('low traffic, low liveness and new workers lower the APR', () => {
  const bondShare = base.bond / base.totalBond;
  const apr = fixedBudgetAprAfterDelegation({
    ...base,
    trafficWeight: bondShare / 1024,
    liveness: 0.9,
    dTenure: 0.5,
  });
  const quality = 0.9 * 0.5 * 0.5;

  assertClose(apr.workerApr, 0.2 * quality);
  assertClose(apr.stakerApr, 0.05 * quality);
});

test('dTenure above 1 does not raise the APR', () => {
  const apr = fixedBudgetAprAfterDelegation({ ...base, dTenure: 2 });

  assertClose(apr.stakerApr, 0.05);
});

test('a worker without a bond gets nothing', () => {
  const apr = fixedBudgetAprAfterDelegation({ ...base, bond: 0 });

  assert.deepEqual(apr, { workerApr: 0, stakerApr: 0 });
});
