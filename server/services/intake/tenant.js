const SINGLE_TENANT_ID = 'single-tenant-demo'

function scopeTenant(query = {}) {
  return { ...query, tenantId: SINGLE_TENANT_ID }
}

module.exports = { SINGLE_TENANT_ID, scopeTenant }
