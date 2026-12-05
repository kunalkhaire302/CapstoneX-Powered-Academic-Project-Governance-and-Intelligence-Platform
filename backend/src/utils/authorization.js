function institutionScope(user) {
  if (!user.institution_id && user.role !== 'student') {
    throw Object.assign(new Error('An institution assignment is required.'), { statusCode: 403 });
  }
  return { institution_id: user.institution_id };
}
module.exports = { institutionScope };
