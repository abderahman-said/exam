/** تمييز العدد: طالب واحد، طالبين، 5 طلاب، 50 طالب */
const counted = (one, two, few, many) => (n) => {
  if (n === 1) return one;
  if (n === 2) return two;
  const rest = n % 100;
  return `${n.toLocaleString('en')} ${rest >= 3 && rest <= 10 ? few : many}`;
};

export const studentsLabel = counted('طالب واحد', 'طالبين', 'طلاب', 'طالب');
export const papersLabel = counted('ورقة واحدة', 'ورقتين', 'ورقات', 'ورقة');
export const daysLabel = counted('يوم واحد', 'يومين', 'أيام', 'يوم');
export const timesLabel = counted('مرة واحدة', 'مرتين', 'مرات', 'مرة');
export const questionsLabel = counted('سؤال واحد', 'سؤالين', 'أسئلة', 'سؤال');
export const answersLabel = counted('إجابة واحدة', 'إجابتين', 'إجابات', 'إجابة');
export const marksLabel = counted('درجة واحدة', 'درجتين', 'درجات', 'درجة');
export const groupsLabel = counted('مجموعة واحدة', 'مجموعتين', 'مجموعات', 'مجموعة');
export const examsLabel = counted('امتحان واحد', 'امتحانين', 'امتحانات', 'امتحان');
export const minutesLabel = counted('دقيقة واحدة', 'دقيقتين', 'دقايق', 'دقيقة');
