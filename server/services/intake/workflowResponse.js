function toObject(document) {
  return typeof document?.toObject === 'function' ? document.toObject() : { ...document }
}

function sanitizeIntakeCase(intakeCase, actor) {
  const result = toObject(intakeCase)

  if (actor.role === 'Applicant') {
    return {
      publicId: result.publicId,
      status: result.status,
      application: result.application,
      ownerId: result.ownerId,
      version: result.version,
      requestedItems: result.requestedItems || [],
      infoRequest: result.infoRequest
        ? {
          requestedItems: result.infoRequest.requestedItems || [],
          request: result.infoRequest.request,
          reply: result.infoRequest.reply,
          requestedAt: result.infoRequest.requestedAt,
          repliedAt: result.infoRequest.repliedAt,
        }
        : null,
      documentChecklist: result.documentChecklist || [],
      createdAt: result.createdAt,
    }
  }

  return result
}

module.exports = { sanitizeIntakeCase }
