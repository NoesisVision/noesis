import type { MethodNode } from '../../../code-parsers/code-model';
import type { MemberNamePolicy } from '../language-profile';

const CHECKED = /^op_Checked/;

/** `|` and `|=` are missing: no element name may contain a `|`, so those two keep their metadata name. */
const OPERATORS: Readonly<Record<string, string>> = {
  op_UnaryPlus: '+',
  op_UnaryNegation: '-',
  op_LogicalNot: '!',
  op_OnesComplement: '~',
  op_Increment: '++',
  op_Decrement: '--',
  op_True: 'true',
  op_False: 'false',
  op_Addition: '+',
  op_Subtraction: '-',
  op_Multiply: '*',
  op_Division: '/',
  op_Modulus: '%',
  op_BitwiseAnd: '&',
  op_ExclusiveOr: '^',
  op_LeftShift: '<<',
  op_RightShift: '>>',
  op_UnsignedRightShift: '>>>',
  op_Equality: '==',
  op_Inequality: '!=',
  op_LessThan: '<',
  op_GreaterThan: '>',
  op_LessThanOrEqual: '<=',
  op_GreaterThanOrEqual: '>=',
  op_IncrementAssignment: '++',
  op_DecrementAssignment: '--',
  op_AdditionAssignment: '+=',
  op_SubtractionAssignment: '-=',
  op_MultiplicationAssignment: '*=',
  op_DivisionAssignment: '/=',
  op_ModulusAssignment: '%=',
  op_BitwiseAndAssignment: '&=',
  op_ExclusiveOrAssignment: '^=',
  op_LeftShiftAssignment: '<<=',
  op_RightShiftAssignment: '>>=',
  op_UnsignedRightShiftAssignment: '>>>=',
};

export const csharpMemberName: MemberNamePolicy = (method, typeName) => {
  if (method.methodKind !== 'operator') return method.name;
  const keyword = CHECKED.test(method.name) ? 'operator checked' : 'operator';
  const conversion = conversionOf(method);
  if (conversion !== null) {
    return `${conversion} ${keyword} ${typeName(method.signature.returnType)}`;
  }
  const symbol = OPERATORS[method.name.replace(CHECKED, 'op_')];
  return symbol === undefined ? method.name : `${keyword} ${symbol}`;
};

function conversionOf(method: MethodNode): string | null {
  const conversion = method.languageSpecific['csharp.conversion'];
  return typeof conversion === 'string' ? conversion : null;
}
