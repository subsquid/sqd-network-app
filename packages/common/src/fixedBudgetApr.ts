export const FIXED_BUDGET_REWARD_RULE = 'fixed_budget';

/** All amounts use the same unit (for example wei). APRs are fractions: 0.2 is 20%. */
export type FixedBudgetAprInput = {
  operatorTargetApr: number;
  delegatorTargetApr: number;
  fixedBudgetPerYear: number;
  totalBond: number;
  totalDelegation: number;
  /** A negative value is an undelegation. */
  delegationChange: number;
  bond: number;
  trafficWeight: number;
  liveness: number;
  dTenure: number;
};

/**
 * The worker and delegator APR (as fractions) under the fixed-budget reward rule, after a
 * change of the network delegation. The delegator APR applies to the full delegation.
 */
export function fixedBudgetAprAfterDelegation(input: FixedBudgetAprInput) {
  const { operatorTargetApr, delegatorTargetApr, fixedBudgetPerYear } = input;
  const { totalBond, totalDelegation, delegationChange } = input;
  const { bond, trafficWeight, liveness, dTenure } = input;

  if (bond <= 0 || totalBond <= 0) return { workerApr: 0, stakerApr: 0 };

  const totalDelegationAfter = Math.max(totalDelegation + delegationChange, 0);
  const cost = operatorTargetApr * totalBond + delegatorTargetApr * totalDelegationAfter;
  const budgetFactor = cost > 0 ? Math.min(1, fixedBudgetPerYear / cost) : 1;

  // The traffic share is compared with the bond share only, not with bond plus delegation.
  const bondShare = bond / totalBond;
  const dTraffic = Math.min(1, (trafficWeight / bondShare) ** 0.1);
  const quality = liveness * dTraffic * Math.min(1, dTenure);

  return {
    workerApr: operatorTargetApr * budgetFactor * quality,
    stakerApr: delegatorTargetApr * budgetFactor * quality,
  };
}
