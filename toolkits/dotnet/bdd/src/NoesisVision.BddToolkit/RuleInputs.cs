using NoesisVision.Annotations.Logical;
using NoesisVision.BddToolkit.Grammar;

namespace NoesisVision.BddToolkit;

/// <summary>The When of a rule whose behavior takes no input, or more than one, with plain arguments.</summary>
[DomainService]
public static class RuleInputs
{
    extension<TOutput>(RuleOnSubject<Nothing, TOutput>.StartStage stage)
    {
        [Step(StepKind.When)]
        public RuleOnSubject<Nothing, TOutput>.WhenStage When(string text) => stage.When(text, default(Nothing));

        [Step(StepKind.When)]
        public RuleOnSubject<Nothing, TOutput>.WhenWithOutputStage When(string text, out TOutput output) =>
            stage.When(text, default(Nothing), out output);
    }

    extension<T1, T2, TOutput>(RuleOnSubject<(T1, T2), TOutput>.StartStage stage)
    {
        [Step(StepKind.When)]
        public RuleOnSubject<(T1, T2), TOutput>.WhenStage When(string text, T1 input1, T2 input2) => stage.When(text, (input1, input2));

        [Step(StepKind.When)]
        public RuleOnSubject<(T1, T2), TOutput>.WhenWithOutputStage When(string text, T1 input1, T2 input2, out TOutput output) =>
            stage.When(text, (input1, input2), out output);
    }

    extension<T1, T2, T3, TOutput>(RuleOnSubject<(T1, T2, T3), TOutput>.StartStage stage)
    {
        [Step(StepKind.When)]
        public RuleOnSubject<(T1, T2, T3), TOutput>.WhenStage When(string text, T1 input1, T2 input2, T3 input3) => stage.When(text, (input1, input2, input3));

        [Step(StepKind.When)]
        public RuleOnSubject<(T1, T2, T3), TOutput>.WhenWithOutputStage When(string text, T1 input1, T2 input2, T3 input3, out TOutput output) =>
            stage.When(text, (input1, input2, input3), out output);
    }

    extension<T1, T2, T3, T4, TOutput>(RuleOnSubject<(T1, T2, T3, T4), TOutput>.StartStage stage)
    {
        [Step(StepKind.When)]
        public RuleOnSubject<(T1, T2, T3, T4), TOutput>.WhenStage When(string text, T1 input1, T2 input2, T3 input3, T4 input4) => stage.When(text, (input1, input2, input3, input4));

        [Step(StepKind.When)]
        public RuleOnSubject<(T1, T2, T3, T4), TOutput>.WhenWithOutputStage When(string text, T1 input1, T2 input2, T3 input3, T4 input4, out TOutput output) =>
            stage.When(text, (input1, input2, input3, input4), out output);
    }

    extension<T1, T2, T3, T4, T5, TOutput>(RuleOnSubject<(T1, T2, T3, T4, T5), TOutput>.StartStage stage)
    {
        [Step(StepKind.When)]
        public RuleOnSubject<(T1, T2, T3, T4, T5), TOutput>.WhenStage When(string text, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5) => stage.When(text, (input1, input2, input3, input4, input5));

        [Step(StepKind.When)]
        public RuleOnSubject<(T1, T2, T3, T4, T5), TOutput>.WhenWithOutputStage When(string text, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5, out TOutput output) =>
            stage.When(text, (input1, input2, input3, input4, input5), out output);
    }

    extension<T1, T2, T3, T4, T5, T6, TOutput>(RuleOnSubject<(T1, T2, T3, T4, T5, T6), TOutput>.StartStage stage)
    {
        [Step(StepKind.When)]
        public RuleOnSubject<(T1, T2, T3, T4, T5, T6), TOutput>.WhenStage When(string text, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5, T6 input6) => stage.When(text, (input1, input2, input3, input4, input5, input6));

        [Step(StepKind.When)]
        public RuleOnSubject<(T1, T2, T3, T4, T5, T6), TOutput>.WhenWithOutputStage When(string text, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5, T6 input6, out TOutput output) =>
            stage.When(text, (input1, input2, input3, input4, input5, input6), out output);
    }

    extension<T1, T2, T3, T4, T5, T6, T7, TOutput>(RuleOnSubject<(T1, T2, T3, T4, T5, T6, T7), TOutput>.StartStage stage)
    {
        [Step(StepKind.When)]
        public RuleOnSubject<(T1, T2, T3, T4, T5, T6, T7), TOutput>.WhenStage When(string text, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5, T6 input6, T7 input7) => stage.When(text, (input1, input2, input3, input4, input5, input6, input7));

        [Step(StepKind.When)]
        public RuleOnSubject<(T1, T2, T3, T4, T5, T6, T7), TOutput>.WhenWithOutputStage When(string text, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5, T6 input6, T7 input7, out TOutput output) =>
            stage.When(text, (input1, input2, input3, input4, input5, input6, input7), out output);
    }

    extension<TOutput>(RuleOnSubject<Nothing, TOutput>.GivenStage stage)
    {
        [Step(StepKind.When)]
        public RuleOnSubject<Nothing, TOutput>.WhenStage When(string text) => stage.When(text, default(Nothing));

        [Step(StepKind.When)]
        public RuleOnSubject<Nothing, TOutput>.WhenWithOutputStage When(string text, out TOutput output) =>
            stage.When(text, default(Nothing), out output);
    }

    extension<T1, T2, TOutput>(RuleOnSubject<(T1, T2), TOutput>.GivenStage stage)
    {
        [Step(StepKind.When)]
        public RuleOnSubject<(T1, T2), TOutput>.WhenStage When(string text, T1 input1, T2 input2) => stage.When(text, (input1, input2));

        [Step(StepKind.When)]
        public RuleOnSubject<(T1, T2), TOutput>.WhenWithOutputStage When(string text, T1 input1, T2 input2, out TOutput output) =>
            stage.When(text, (input1, input2), out output);
    }

    extension<T1, T2, T3, TOutput>(RuleOnSubject<(T1, T2, T3), TOutput>.GivenStage stage)
    {
        [Step(StepKind.When)]
        public RuleOnSubject<(T1, T2, T3), TOutput>.WhenStage When(string text, T1 input1, T2 input2, T3 input3) => stage.When(text, (input1, input2, input3));

        [Step(StepKind.When)]
        public RuleOnSubject<(T1, T2, T3), TOutput>.WhenWithOutputStage When(string text, T1 input1, T2 input2, T3 input3, out TOutput output) =>
            stage.When(text, (input1, input2, input3), out output);
    }

    extension<T1, T2, T3, T4, TOutput>(RuleOnSubject<(T1, T2, T3, T4), TOutput>.GivenStage stage)
    {
        [Step(StepKind.When)]
        public RuleOnSubject<(T1, T2, T3, T4), TOutput>.WhenStage When(string text, T1 input1, T2 input2, T3 input3, T4 input4) => stage.When(text, (input1, input2, input3, input4));

        [Step(StepKind.When)]
        public RuleOnSubject<(T1, T2, T3, T4), TOutput>.WhenWithOutputStage When(string text, T1 input1, T2 input2, T3 input3, T4 input4, out TOutput output) =>
            stage.When(text, (input1, input2, input3, input4), out output);
    }

    extension<T1, T2, T3, T4, T5, TOutput>(RuleOnSubject<(T1, T2, T3, T4, T5), TOutput>.GivenStage stage)
    {
        [Step(StepKind.When)]
        public RuleOnSubject<(T1, T2, T3, T4, T5), TOutput>.WhenStage When(string text, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5) => stage.When(text, (input1, input2, input3, input4, input5));

        [Step(StepKind.When)]
        public RuleOnSubject<(T1, T2, T3, T4, T5), TOutput>.WhenWithOutputStage When(string text, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5, out TOutput output) =>
            stage.When(text, (input1, input2, input3, input4, input5), out output);
    }

    extension<T1, T2, T3, T4, T5, T6, TOutput>(RuleOnSubject<(T1, T2, T3, T4, T5, T6), TOutput>.GivenStage stage)
    {
        [Step(StepKind.When)]
        public RuleOnSubject<(T1, T2, T3, T4, T5, T6), TOutput>.WhenStage When(string text, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5, T6 input6) => stage.When(text, (input1, input2, input3, input4, input5, input6));

        [Step(StepKind.When)]
        public RuleOnSubject<(T1, T2, T3, T4, T5, T6), TOutput>.WhenWithOutputStage When(string text, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5, T6 input6, out TOutput output) =>
            stage.When(text, (input1, input2, input3, input4, input5, input6), out output);
    }

    extension<T1, T2, T3, T4, T5, T6, T7, TOutput>(RuleOnSubject<(T1, T2, T3, T4, T5, T6, T7), TOutput>.GivenStage stage)
    {
        [Step(StepKind.When)]
        public RuleOnSubject<(T1, T2, T3, T4, T5, T6, T7), TOutput>.WhenStage When(string text, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5, T6 input6, T7 input7) => stage.When(text, (input1, input2, input3, input4, input5, input6, input7));

        [Step(StepKind.When)]
        public RuleOnSubject<(T1, T2, T3, T4, T5, T6, T7), TOutput>.WhenWithOutputStage When(string text, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5, T6 input6, T7 input7, out TOutput output) =>
            stage.When(text, (input1, input2, input3, input4, input5, input6, input7), out output);
    }

    extension<TOutput>(RuleOnSubject<Nothing, TOutput>.ThenStage stage)
    {
        [Step(StepKind.When)]
        public RuleOnSubject<Nothing, TOutput>.WhenStage When(string text) => stage.When(text, default(Nothing));

        [Step(StepKind.When)]
        public RuleOnSubject<Nothing, TOutput>.WhenWithOutputStage When(string text, out TOutput output) =>
            stage.When(text, default(Nothing), out output);
    }

    extension<T1, T2, TOutput>(RuleOnSubject<(T1, T2), TOutput>.ThenStage stage)
    {
        [Step(StepKind.When)]
        public RuleOnSubject<(T1, T2), TOutput>.WhenStage When(string text, T1 input1, T2 input2) => stage.When(text, (input1, input2));

        [Step(StepKind.When)]
        public RuleOnSubject<(T1, T2), TOutput>.WhenWithOutputStage When(string text, T1 input1, T2 input2, out TOutput output) =>
            stage.When(text, (input1, input2), out output);
    }

    extension<T1, T2, T3, TOutput>(RuleOnSubject<(T1, T2, T3), TOutput>.ThenStage stage)
    {
        [Step(StepKind.When)]
        public RuleOnSubject<(T1, T2, T3), TOutput>.WhenStage When(string text, T1 input1, T2 input2, T3 input3) => stage.When(text, (input1, input2, input3));

        [Step(StepKind.When)]
        public RuleOnSubject<(T1, T2, T3), TOutput>.WhenWithOutputStage When(string text, T1 input1, T2 input2, T3 input3, out TOutput output) =>
            stage.When(text, (input1, input2, input3), out output);
    }

    extension<T1, T2, T3, T4, TOutput>(RuleOnSubject<(T1, T2, T3, T4), TOutput>.ThenStage stage)
    {
        [Step(StepKind.When)]
        public RuleOnSubject<(T1, T2, T3, T4), TOutput>.WhenStage When(string text, T1 input1, T2 input2, T3 input3, T4 input4) => stage.When(text, (input1, input2, input3, input4));

        [Step(StepKind.When)]
        public RuleOnSubject<(T1, T2, T3, T4), TOutput>.WhenWithOutputStage When(string text, T1 input1, T2 input2, T3 input3, T4 input4, out TOutput output) =>
            stage.When(text, (input1, input2, input3, input4), out output);
    }

    extension<T1, T2, T3, T4, T5, TOutput>(RuleOnSubject<(T1, T2, T3, T4, T5), TOutput>.ThenStage stage)
    {
        [Step(StepKind.When)]
        public RuleOnSubject<(T1, T2, T3, T4, T5), TOutput>.WhenStage When(string text, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5) => stage.When(text, (input1, input2, input3, input4, input5));

        [Step(StepKind.When)]
        public RuleOnSubject<(T1, T2, T3, T4, T5), TOutput>.WhenWithOutputStage When(string text, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5, out TOutput output) =>
            stage.When(text, (input1, input2, input3, input4, input5), out output);
    }

    extension<T1, T2, T3, T4, T5, T6, TOutput>(RuleOnSubject<(T1, T2, T3, T4, T5, T6), TOutput>.ThenStage stage)
    {
        [Step(StepKind.When)]
        public RuleOnSubject<(T1, T2, T3, T4, T5, T6), TOutput>.WhenStage When(string text, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5, T6 input6) => stage.When(text, (input1, input2, input3, input4, input5, input6));

        [Step(StepKind.When)]
        public RuleOnSubject<(T1, T2, T3, T4, T5, T6), TOutput>.WhenWithOutputStage When(string text, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5, T6 input6, out TOutput output) =>
            stage.When(text, (input1, input2, input3, input4, input5, input6), out output);
    }

    extension<T1, T2, T3, T4, T5, T6, T7, TOutput>(RuleOnSubject<(T1, T2, T3, T4, T5, T6, T7), TOutput>.ThenStage stage)
    {
        [Step(StepKind.When)]
        public RuleOnSubject<(T1, T2, T3, T4, T5, T6, T7), TOutput>.WhenStage When(string text, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5, T6 input6, T7 input7) => stage.When(text, (input1, input2, input3, input4, input5, input6, input7));

        [Step(StepKind.When)]
        public RuleOnSubject<(T1, T2, T3, T4, T5, T6, T7), TOutput>.WhenWithOutputStage When(string text, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5, T6 input6, T7 input7, out TOutput output) =>
            stage.When(text, (input1, input2, input3, input4, input5, input6, input7), out output);
    }

    extension<TOutput>(RuleViaDriver<Nothing, TOutput>.StartStage stage)
    {
        [Step(StepKind.When)]
        public RuleViaDriver<Nothing, TOutput>.WhenStage When(string text) => stage.When(text, default(Nothing));

        [Step(StepKind.When)]
        public RuleViaDriver<Nothing, TOutput>.WhenWithOutputStage When(string text, out TOutput output) =>
            stage.When(text, default(Nothing), out output);
    }

    extension<T1, T2, TOutput>(RuleViaDriver<(T1, T2), TOutput>.StartStage stage)
    {
        [Step(StepKind.When)]
        public RuleViaDriver<(T1, T2), TOutput>.WhenStage When(string text, T1 input1, T2 input2) => stage.When(text, (input1, input2));

        [Step(StepKind.When)]
        public RuleViaDriver<(T1, T2), TOutput>.WhenWithOutputStage When(string text, T1 input1, T2 input2, out TOutput output) =>
            stage.When(text, (input1, input2), out output);
    }

    extension<T1, T2, T3, TOutput>(RuleViaDriver<(T1, T2, T3), TOutput>.StartStage stage)
    {
        [Step(StepKind.When)]
        public RuleViaDriver<(T1, T2, T3), TOutput>.WhenStage When(string text, T1 input1, T2 input2, T3 input3) => stage.When(text, (input1, input2, input3));

        [Step(StepKind.When)]
        public RuleViaDriver<(T1, T2, T3), TOutput>.WhenWithOutputStage When(string text, T1 input1, T2 input2, T3 input3, out TOutput output) =>
            stage.When(text, (input1, input2, input3), out output);
    }

    extension<T1, T2, T3, T4, TOutput>(RuleViaDriver<(T1, T2, T3, T4), TOutput>.StartStage stage)
    {
        [Step(StepKind.When)]
        public RuleViaDriver<(T1, T2, T3, T4), TOutput>.WhenStage When(string text, T1 input1, T2 input2, T3 input3, T4 input4) => stage.When(text, (input1, input2, input3, input4));

        [Step(StepKind.When)]
        public RuleViaDriver<(T1, T2, T3, T4), TOutput>.WhenWithOutputStage When(string text, T1 input1, T2 input2, T3 input3, T4 input4, out TOutput output) =>
            stage.When(text, (input1, input2, input3, input4), out output);
    }

    extension<T1, T2, T3, T4, T5, TOutput>(RuleViaDriver<(T1, T2, T3, T4, T5), TOutput>.StartStage stage)
    {
        [Step(StepKind.When)]
        public RuleViaDriver<(T1, T2, T3, T4, T5), TOutput>.WhenStage When(string text, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5) => stage.When(text, (input1, input2, input3, input4, input5));

        [Step(StepKind.When)]
        public RuleViaDriver<(T1, T2, T3, T4, T5), TOutput>.WhenWithOutputStage When(string text, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5, out TOutput output) =>
            stage.When(text, (input1, input2, input3, input4, input5), out output);
    }

    extension<T1, T2, T3, T4, T5, T6, TOutput>(RuleViaDriver<(T1, T2, T3, T4, T5, T6), TOutput>.StartStage stage)
    {
        [Step(StepKind.When)]
        public RuleViaDriver<(T1, T2, T3, T4, T5, T6), TOutput>.WhenStage When(string text, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5, T6 input6) => stage.When(text, (input1, input2, input3, input4, input5, input6));

        [Step(StepKind.When)]
        public RuleViaDriver<(T1, T2, T3, T4, T5, T6), TOutput>.WhenWithOutputStage When(string text, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5, T6 input6, out TOutput output) =>
            stage.When(text, (input1, input2, input3, input4, input5, input6), out output);
    }

    extension<T1, T2, T3, T4, T5, T6, T7, TOutput>(RuleViaDriver<(T1, T2, T3, T4, T5, T6, T7), TOutput>.StartStage stage)
    {
        [Step(StepKind.When)]
        public RuleViaDriver<(T1, T2, T3, T4, T5, T6, T7), TOutput>.WhenStage When(string text, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5, T6 input6, T7 input7) => stage.When(text, (input1, input2, input3, input4, input5, input6, input7));

        [Step(StepKind.When)]
        public RuleViaDriver<(T1, T2, T3, T4, T5, T6, T7), TOutput>.WhenWithOutputStage When(string text, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5, T6 input6, T7 input7, out TOutput output) =>
            stage.When(text, (input1, input2, input3, input4, input5, input6, input7), out output);
    }

    extension<TOutput>(RuleViaDriver<Nothing, TOutput>.GivenStage stage)
    {
        [Step(StepKind.When)]
        public RuleViaDriver<Nothing, TOutput>.WhenStage When(string text) => stage.When(text, default(Nothing));

        [Step(StepKind.When)]
        public RuleViaDriver<Nothing, TOutput>.WhenWithOutputStage When(string text, out TOutput output) =>
            stage.When(text, default(Nothing), out output);
    }

    extension<T1, T2, TOutput>(RuleViaDriver<(T1, T2), TOutput>.GivenStage stage)
    {
        [Step(StepKind.When)]
        public RuleViaDriver<(T1, T2), TOutput>.WhenStage When(string text, T1 input1, T2 input2) => stage.When(text, (input1, input2));

        [Step(StepKind.When)]
        public RuleViaDriver<(T1, T2), TOutput>.WhenWithOutputStage When(string text, T1 input1, T2 input2, out TOutput output) =>
            stage.When(text, (input1, input2), out output);
    }

    extension<T1, T2, T3, TOutput>(RuleViaDriver<(T1, T2, T3), TOutput>.GivenStage stage)
    {
        [Step(StepKind.When)]
        public RuleViaDriver<(T1, T2, T3), TOutput>.WhenStage When(string text, T1 input1, T2 input2, T3 input3) => stage.When(text, (input1, input2, input3));

        [Step(StepKind.When)]
        public RuleViaDriver<(T1, T2, T3), TOutput>.WhenWithOutputStage When(string text, T1 input1, T2 input2, T3 input3, out TOutput output) =>
            stage.When(text, (input1, input2, input3), out output);
    }

    extension<T1, T2, T3, T4, TOutput>(RuleViaDriver<(T1, T2, T3, T4), TOutput>.GivenStage stage)
    {
        [Step(StepKind.When)]
        public RuleViaDriver<(T1, T2, T3, T4), TOutput>.WhenStage When(string text, T1 input1, T2 input2, T3 input3, T4 input4) => stage.When(text, (input1, input2, input3, input4));

        [Step(StepKind.When)]
        public RuleViaDriver<(T1, T2, T3, T4), TOutput>.WhenWithOutputStage When(string text, T1 input1, T2 input2, T3 input3, T4 input4, out TOutput output) =>
            stage.When(text, (input1, input2, input3, input4), out output);
    }

    extension<T1, T2, T3, T4, T5, TOutput>(RuleViaDriver<(T1, T2, T3, T4, T5), TOutput>.GivenStage stage)
    {
        [Step(StepKind.When)]
        public RuleViaDriver<(T1, T2, T3, T4, T5), TOutput>.WhenStage When(string text, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5) => stage.When(text, (input1, input2, input3, input4, input5));

        [Step(StepKind.When)]
        public RuleViaDriver<(T1, T2, T3, T4, T5), TOutput>.WhenWithOutputStage When(string text, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5, out TOutput output) =>
            stage.When(text, (input1, input2, input3, input4, input5), out output);
    }

    extension<T1, T2, T3, T4, T5, T6, TOutput>(RuleViaDriver<(T1, T2, T3, T4, T5, T6), TOutput>.GivenStage stage)
    {
        [Step(StepKind.When)]
        public RuleViaDriver<(T1, T2, T3, T4, T5, T6), TOutput>.WhenStage When(string text, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5, T6 input6) => stage.When(text, (input1, input2, input3, input4, input5, input6));

        [Step(StepKind.When)]
        public RuleViaDriver<(T1, T2, T3, T4, T5, T6), TOutput>.WhenWithOutputStage When(string text, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5, T6 input6, out TOutput output) =>
            stage.When(text, (input1, input2, input3, input4, input5, input6), out output);
    }

    extension<T1, T2, T3, T4, T5, T6, T7, TOutput>(RuleViaDriver<(T1, T2, T3, T4, T5, T6, T7), TOutput>.GivenStage stage)
    {
        [Step(StepKind.When)]
        public RuleViaDriver<(T1, T2, T3, T4, T5, T6, T7), TOutput>.WhenStage When(string text, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5, T6 input6, T7 input7) => stage.When(text, (input1, input2, input3, input4, input5, input6, input7));

        [Step(StepKind.When)]
        public RuleViaDriver<(T1, T2, T3, T4, T5, T6, T7), TOutput>.WhenWithOutputStage When(string text, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5, T6 input6, T7 input7, out TOutput output) =>
            stage.When(text, (input1, input2, input3, input4, input5, input6, input7), out output);
    }

    extension<TOutput>(RuleViaDriver<Nothing, TOutput>.ThenStage stage)
    {
        [Step(StepKind.When)]
        public RuleViaDriver<Nothing, TOutput>.WhenStage When(string text) => stage.When(text, default(Nothing));

        [Step(StepKind.When)]
        public RuleViaDriver<Nothing, TOutput>.WhenWithOutputStage When(string text, out TOutput output) =>
            stage.When(text, default(Nothing), out output);
    }

    extension<T1, T2, TOutput>(RuleViaDriver<(T1, T2), TOutput>.ThenStage stage)
    {
        [Step(StepKind.When)]
        public RuleViaDriver<(T1, T2), TOutput>.WhenStage When(string text, T1 input1, T2 input2) => stage.When(text, (input1, input2));

        [Step(StepKind.When)]
        public RuleViaDriver<(T1, T2), TOutput>.WhenWithOutputStage When(string text, T1 input1, T2 input2, out TOutput output) =>
            stage.When(text, (input1, input2), out output);
    }

    extension<T1, T2, T3, TOutput>(RuleViaDriver<(T1, T2, T3), TOutput>.ThenStage stage)
    {
        [Step(StepKind.When)]
        public RuleViaDriver<(T1, T2, T3), TOutput>.WhenStage When(string text, T1 input1, T2 input2, T3 input3) => stage.When(text, (input1, input2, input3));

        [Step(StepKind.When)]
        public RuleViaDriver<(T1, T2, T3), TOutput>.WhenWithOutputStage When(string text, T1 input1, T2 input2, T3 input3, out TOutput output) =>
            stage.When(text, (input1, input2, input3), out output);
    }

    extension<T1, T2, T3, T4, TOutput>(RuleViaDriver<(T1, T2, T3, T4), TOutput>.ThenStage stage)
    {
        [Step(StepKind.When)]
        public RuleViaDriver<(T1, T2, T3, T4), TOutput>.WhenStage When(string text, T1 input1, T2 input2, T3 input3, T4 input4) => stage.When(text, (input1, input2, input3, input4));

        [Step(StepKind.When)]
        public RuleViaDriver<(T1, T2, T3, T4), TOutput>.WhenWithOutputStage When(string text, T1 input1, T2 input2, T3 input3, T4 input4, out TOutput output) =>
            stage.When(text, (input1, input2, input3, input4), out output);
    }

    extension<T1, T2, T3, T4, T5, TOutput>(RuleViaDriver<(T1, T2, T3, T4, T5), TOutput>.ThenStage stage)
    {
        [Step(StepKind.When)]
        public RuleViaDriver<(T1, T2, T3, T4, T5), TOutput>.WhenStage When(string text, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5) => stage.When(text, (input1, input2, input3, input4, input5));

        [Step(StepKind.When)]
        public RuleViaDriver<(T1, T2, T3, T4, T5), TOutput>.WhenWithOutputStage When(string text, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5, out TOutput output) =>
            stage.When(text, (input1, input2, input3, input4, input5), out output);
    }

    extension<T1, T2, T3, T4, T5, T6, TOutput>(RuleViaDriver<(T1, T2, T3, T4, T5, T6), TOutput>.ThenStage stage)
    {
        [Step(StepKind.When)]
        public RuleViaDriver<(T1, T2, T3, T4, T5, T6), TOutput>.WhenStage When(string text, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5, T6 input6) => stage.When(text, (input1, input2, input3, input4, input5, input6));

        [Step(StepKind.When)]
        public RuleViaDriver<(T1, T2, T3, T4, T5, T6), TOutput>.WhenWithOutputStage When(string text, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5, T6 input6, out TOutput output) =>
            stage.When(text, (input1, input2, input3, input4, input5, input6), out output);
    }

    extension<T1, T2, T3, T4, T5, T6, T7, TOutput>(RuleViaDriver<(T1, T2, T3, T4, T5, T6, T7), TOutput>.ThenStage stage)
    {
        [Step(StepKind.When)]
        public RuleViaDriver<(T1, T2, T3, T4, T5, T6, T7), TOutput>.WhenStage When(string text, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5, T6 input6, T7 input7) => stage.When(text, (input1, input2, input3, input4, input5, input6, input7));

        [Step(StepKind.When)]
        public RuleViaDriver<(T1, T2, T3, T4, T5, T6, T7), TOutput>.WhenWithOutputStage When(string text, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5, T6 input6, T7 input7, out TOutput output) =>
            stage.When(text, (input1, input2, input3, input4, input5, input6, input7), out output);
    }
}
