import type { Signature } from '../../../code-parsers/code-model';
import type { KnownDelegateSignature } from '../language-profile';

const USE_CASE = 'T:NoesisVision.TechToolkit.UseCase`2';

/** `UseCase<TInput, TOutput>` of the tech toolkit: `Task<TOutput> Invoke(TInput input)`. */
export const useCaseSignature: KnownDelegateSignature = (
  delegate,
  typeArguments,
) => {
  const [input, output] = typeArguments;
  if (delegate !== USE_CASE || input === undefined || output === undefined) {
    return null;
  }
  const signature: Signature = {
    parameters: [
      {
        name: 'input',
        type: input,
        passing: 'value',
        variadic: false,
        optional: false,
        defaultValue: null,
        annotations: [],
        languageSpecific: {},
      },
    ],
    returnType: output,
    returnPassing: 'value',
    returnAnnotations: [],
  };
  return signature;
};
