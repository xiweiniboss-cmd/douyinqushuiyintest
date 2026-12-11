// Isolate legacy parser tests from the separately tested shared D1 policy.
export const permitted = {
  REDFOX_NETWORK_SECRET: 'unit-test-network-secret',
  REDFOX_BUDGET_DB: { prepare(sql) {
    if (!sql.includes('INSERT INTO rf_attempt') && !sql.startsWith('UPDATE rf_attempt')) throw new Error('unexpected budget query');
    return { bind() { return { async first() { return {ordinal: 0}; } }; } };
  } },
};
