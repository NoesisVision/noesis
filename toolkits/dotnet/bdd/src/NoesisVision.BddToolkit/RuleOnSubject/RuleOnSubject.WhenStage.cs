using NoesisVision.Annotations.Logical;
using System.Runtime.CompilerServices;
using NoesisVision.BddToolkit.Grammar;

namespace NoesisVision.BddToolkit;

public static partial class RuleOnSubject<TInput, TOutput>
{
    [ValueObject]
    public readonly struct WhenStage
    {
        private readonly RuleRun<TInput, TOutput> _run;

        internal WhenStage(RuleRun<TInput, TOutput> run) => _run = run;

        [Step(StepKind.Then)]
        public ThenStage Then(string text, bool holds, [CallerArgumentExpression(nameof(holds))] string condition = "")
        {
            _run.Check("Then", text, holds, condition);
            return new(_run);
        }

        [Step(StepKind.Then)]
        public ThenStage Then(string text, Func<bool> holds, [CallerArgumentExpression(nameof(holds))] string condition = "")
        {
            _run.Check("Then", text, holds, condition);
            return new(_run);
        }

        [Step(StepKind.Then)]
        public ThenStage Then(string text, Func<Task<bool>> holds, [CallerArgumentExpression(nameof(holds))] string condition = "")
        {
            _run.Check("Then", text, holds, condition);
            return new(_run);
        }

        [Step(StepKind.Then)]
        public ThenStage Then(string text, Action step)
        {
            _run.Run("Then", text, step);
            return new(_run);
        }

        [Step(StepKind.Then)]
        public ThenStage Then(string text, Func<Task> step)
        {
            _run.Run("Then", text, step);
            return new(_run);
        }

        /// <summary>The last action of the When before it must have been refused with this error.</summary>
        [Step(StepKind.Then)]
        public ThenStage ThenThrows<TException>(string text) where TException : Exception
        {
            _run.Throws<TException>(text, null, "");
            return new(_run);
        }

        /// <summary>The last action of the When before it must have been refused with this error, and the error must match.</summary>
        [Step(StepKind.Then)]
        public ThenStage ThenThrows<TException>(string text, Func<TException, bool> matches,
            [CallerArgumentExpression(nameof(matches))] string condition = "") where TException : Exception
        {
            _run.Throws(text, matches, condition);
            return new(_run);
        }

        [Step(StepKind.Then)]
        public ThenStage Then<TOut>(string text, Behavior<Nothing, TOut> behavior)
        {
            _run.Execute("Then", text, null, behavior, default(Nothing));
            return new(_run);
        }

        [Step(StepKind.Then)]
        public ThenStage Then<TOut>(string text, Behavior<Nothing, TOut> behavior, out TOut output)
        {
            output = _run.Execute("Then", text, null, behavior, default(Nothing));
            return new(_run);
        }

        [Step(StepKind.Then)]
        public ThenStage Then<TIn, TOut>(string text, Behavior<TIn, TOut> behavior, TIn input)
        {
            _run.Execute("Then", text, null, behavior, input);
            return new(_run);
        }

        [Step(StepKind.Then)]
        public ThenStage Then<TIn, TOut>(string text, Behavior<TIn, TOut> behavior, TIn input, out TOut output)
        {
            output = _run.Execute("Then", text, null, behavior, input);
            return new(_run);
        }

        [Step(StepKind.Then)]
        public ThenStage Then<T1, T2, TOut>(string text, Behavior<(T1, T2), TOut> behavior, T1 input1, T2 input2)
        {
            _run.Execute("Then", text, null, behavior, (input1, input2));
            return new(_run);
        }

        [Step(StepKind.Then)]
        public ThenStage Then<T1, T2, TOut>(string text, Behavior<(T1, T2), TOut> behavior, T1 input1, T2 input2, out TOut output)
        {
            output = _run.Execute("Then", text, null, behavior, (input1, input2));
            return new(_run);
        }

        [Step(StepKind.Then)]
        public ThenStage Then<T1, T2, T3, TOut>(string text, Behavior<(T1, T2, T3), TOut> behavior, T1 input1, T2 input2, T3 input3)
        {
            _run.Execute("Then", text, null, behavior, (input1, input2, input3));
            return new(_run);
        }

        [Step(StepKind.Then)]
        public ThenStage Then<T1, T2, T3, TOut>(string text, Behavior<(T1, T2, T3), TOut> behavior, T1 input1, T2 input2, T3 input3, out TOut output)
        {
            output = _run.Execute("Then", text, null, behavior, (input1, input2, input3));
            return new(_run);
        }

        [Step(StepKind.Then)]
        public ThenStage Then<T1, T2, T3, T4, TOut>(string text, Behavior<(T1, T2, T3, T4), TOut> behavior, T1 input1, T2 input2, T3 input3, T4 input4)
        {
            _run.Execute("Then", text, null, behavior, (input1, input2, input3, input4));
            return new(_run);
        }

        [Step(StepKind.Then)]
        public ThenStage Then<T1, T2, T3, T4, TOut>(string text, Behavior<(T1, T2, T3, T4), TOut> behavior, T1 input1, T2 input2, T3 input3, T4 input4, out TOut output)
        {
            output = _run.Execute("Then", text, null, behavior, (input1, input2, input3, input4));
            return new(_run);
        }

        [Step(StepKind.Then)]
        public ThenStage Then<T1, T2, T3, T4, T5, TOut>(string text, Behavior<(T1, T2, T3, T4, T5), TOut> behavior, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5)
        {
            _run.Execute("Then", text, null, behavior, (input1, input2, input3, input4, input5));
            return new(_run);
        }

        [Step(StepKind.Then)]
        public ThenStage Then<T1, T2, T3, T4, T5, TOut>(string text, Behavior<(T1, T2, T3, T4, T5), TOut> behavior, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5, out TOut output)
        {
            output = _run.Execute("Then", text, null, behavior, (input1, input2, input3, input4, input5));
            return new(_run);
        }

        [Step(StepKind.Then)]
        public ThenStage Then<T1, T2, T3, T4, T5, T6, TOut>(string text, Behavior<(T1, T2, T3, T4, T5, T6), TOut> behavior, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5, T6 input6)
        {
            _run.Execute("Then", text, null, behavior, (input1, input2, input3, input4, input5, input6));
            return new(_run);
        }

        [Step(StepKind.Then)]
        public ThenStage Then<T1, T2, T3, T4, T5, T6, TOut>(string text, Behavior<(T1, T2, T3, T4, T5, T6), TOut> behavior, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5, T6 input6, out TOut output)
        {
            output = _run.Execute("Then", text, null, behavior, (input1, input2, input3, input4, input5, input6));
            return new(_run);
        }

        [Step(StepKind.Then)]
        public ThenStage Then<T1, T2, T3, T4, T5, T6, T7, TOut>(string text, Behavior<(T1, T2, T3, T4, T5, T6, T7), TOut> behavior, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5, T6 input6, T7 input7)
        {
            _run.Execute("Then", text, null, behavior, (input1, input2, input3, input4, input5, input6, input7));
            return new(_run);
        }

        [Step(StepKind.Then)]
        public ThenStage Then<T1, T2, T3, T4, T5, T6, T7, TOut>(string text, Behavior<(T1, T2, T3, T4, T5, T6, T7), TOut> behavior, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5, T6 input6, T7 input7, out TOut output)
        {
            output = _run.Execute("Then", text, null, behavior, (input1, input2, input3, input4, input5, input6, input7));
            return new(_run);
        }
    }
}
