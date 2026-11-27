export function feeAppliesToStudent(fee, student, classIds) {
  return fee.appliesTo === 'all'
    || (fee.appliesTo === 'level' && fee.targetLevel === student.level)
    || (fee.appliesTo === 'class' && classIds.includes(fee.targetClassId));
}
