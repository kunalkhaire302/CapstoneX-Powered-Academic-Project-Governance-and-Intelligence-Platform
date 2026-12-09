'use strict';
const { randomUUID } = require('crypto');
const { sequelize, Institution, User } = require('../models');
const catalog = require('./catalog');

async function academic(teams, reference, transaction) {
  const db = sequelize.getQueryInterface();
  const options = { transaction };
  const institution = await Institution.create(
    {
      name: 'CapstoneX Institute of Technology — Demo University',
      settings_json: {
        team_policy: { minimum: 2, default_capacity: 4 },
        dataset_version: 'academic-v1',
      },
    },
    options
  );
  const units = [];
  function unit(kind, name, parent, term) {
    const row = {
      id: randomUUID(),
      institution_id: institution.id,
      kind,
      name,
      parent_id: parent?.id || null,
      parent_kind: parent?.kind || null,
      term_id: term?.id || null,
    };
    units.push(row);
    return row;
  }
  const campus = unit('campus', 'Innovation Campus');
  const year = reference.getUTCFullYear();
  const terms = [unit('term', `Studio · ${year}`), unit('term', `Studio · ${year - 1}`)];
  const cohorts = catalog.departments.map((name) => {
    const program = unit('program', 'B.Tech', unit('department', name, campus));
    return terms.map((term) => unit('cohort', 'Final-year studio', program, term));
  });
  await db.bulkInsert('academic_units', units, options);
  const admin = {
    id: randomUUID(),
    role: 'admin',
    name: 'Anika Dhar',
    email: 'registrar@example.invalid',
  };
  const mentors = Array.from({ length: Math.max(4, Math.ceil(teams * 0.625)) }, (_, i) => ({
    id: randomUUID(),
    role: 'mentor',
    name: 'Dr. ' + catalog.name(i + 48),
    email: `faculty.${i + 1}@example.invalid`,
    department: catalog.departments[i % 4],
    mentor_capacity: 4,
    skills: [catalog.skills[i % 18], catalog.skills[(i + 5) % 18]],
    bio: `Supervises applied research in ${catalog.projects[i % 16][2].toLowerCase()}.`,
  }));
  const historical = (i) => i % 12 === 11 || (teams === 8 && i === 7);
  const students = Array.from({ length: teams * 5 }, (_, i) => ({
    is_active: !(i < teams * 4 && historical(Math.floor(i / 4))),
    id: randomUUID(),
    role: 'student',
    name: catalog.name(i),
    email: `student.${i + 1}@example.invalid`,
    sap_id: `CX-${year}-${1001 + i}`,
    department: catalog.departments[Math.floor(i / 4) % 4],
    skills:
      i % 11 === 10
        ? []
        : [catalog.skills[i % 18], catalog.skills[(i + 7) % 18], catalog.skills[(i + 3) % 18]],
    interests: [catalog.projects[Math.floor(i / 4) % 16][2]],
    roll_no: String(1001 + i),
  }));
  const start = new Date(reference.getTime() - 450 * 86400000);
  await User.bulkCreate(
    [admin, ...mentors, ...students].map((u) => ({
      ...u,
      institution_id: institution.id,
      createdAt: start,
      updatedAt: start,
    })),
    options
  );
  await db.bulkInsert(
    'cohort_enrollments',
    students.map((s, i) => ({
      student_id: s.id,
      institution_id: institution.id,
      cohort_id:
        cohorts[Math.floor(i / 4) % 4][Number(i < teams * 4 && historical(Math.floor(i / 4)))].id,
      enrolled_at: start,
    })),
    options
  );
  const rubric = {
    id: randomUUID(),
    name: 'Engineering project review',
    version: 1,
    criteria: [
      { label: 'Verification evidence', maximum: 40 },
      { label: 'Implementation', maximum: 40 },
      { label: 'Communication', maximum: 20 },
    ],
  };
  await db.bulkInsert(
    'assessment_rubrics',
    [
      {
        ...rubric,
        criteria: JSON.stringify(rubric.criteria),
        institution_id: institution.id,
        created_by: admin.id,
        created_at: start,
      },
    ],
    options
  );
  return { institution, admin, mentors, students, cohorts, rubric, historical };
}
module.exports = academic;
