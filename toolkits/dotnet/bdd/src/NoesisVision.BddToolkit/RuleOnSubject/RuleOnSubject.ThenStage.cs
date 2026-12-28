using NoesisVision.Annotations.Logical;
using System.Runtime.CompilerServices;
using NoesisVision.BddToolkit.Grammar;

namespace NoesisVision.BddToolkit;

public static partial class RuleOnSubject<TInput, TOutput>
{
    [ValueObject]
    public readonly struct ThenStage
    {
        private readonly RuleRun<TInput, TOutput> _run;

        internal ThenStage(RuleRun<TInput, TOutput> run) => _run = run;

        [Step(StepKind.Then)]
        public ThenStage Then(string text, bool holds, [CallerArgumentExpression(nameof(holds))] string condition = "")
        {
            _run.Check("Then", text, holds, condition);
            return this;
        }

        [Step(StepKind.Same)]
        public ThenStage And(string text, bool holds, [CallerArgumentExpression(nameof(holds))] string condition = "")
        {
            _run.Check("And", text, holds, condition);
            return this;
        }

        [Step(StepKind.Then)]
        public ThenStage Then(string text, Func<bool> holds, [CallerArgumentExpression(nameof(holds))] string condition = "")
        {
            _run.Check("Then", text, holds, condition);
            return this;
        }

        [Step(StepKind.Then)]
        public ThenStage Then(string text, Func<Task<bool>> holds, [CallerArgumentExpression(nameof(holds))] string condition = "")
        {
            _run.Check("Then", text, holds, condition);
            return this;
        }

        [Step(StepKind.Then)]
        public ThenStage Then(string text, Action step)
        {
            _run.Run("Then", text, step);
            return this;
        }

        [Step(StepKind.Then)]
        public ThenStage Then(string text, Func<Task> step)
        {
            _run.Run("Then", text, step);
            return this;
        }

        [Step(StepKind.Same)]
        public ThenStage And(string text, Func<bool> holds, [CallerArgumentExpression(nameof(holds))] string condition = "")
        {
            _run.Check("And", text, holds, condition);
            return this;
        }

        [Step(StepKind.Same)]
        public ThenStage And(string text, Func<Task<bool>> holds, [CallerArgumentExpression(nameof(holds))] string condition = "")
        {
            _run.Check("And", text, holds, condition);
            return this;
        }

        [Step(StepKind.Same)]
        public ThenStage And(string text, Action step)
        {
            _run.Run("And", text, step);
            return this;
        }

        [Step(StepKind.Same)]
        public ThenStage And(string text, Func<Task> step)
        {
            _run.Run("And", text, step);
            return this;
        }

        [Step(StepKind.Then)]
        public ThenStage Then<TOut>(string text, Behavior<Nothing, TOut> behavior)
        {
            _run.Execute("Then", text, null, behavior, default(Nothing));
            return this;
        }

        [Step(StepKind.Then)]
        public ThenStage Then<TOut>(string text, Behavior<Nothing, TOut> behavior, out TOut output)
        {
            output = _run.Execute("Then", text, null, behavior, default(Nothing));
            return this;
        }

        [Step(StepKind.Then)]
        public ThenStage Then<TIn, TOut>(string text, Behavior<TIn, TOut> behavior, TIn input)
        {
            _run.Execute("Then", text, null, behavior, input);
            return this;
        }

        [Step(StepKind.Then)]
        public ThenStage Then<TIn, TOut>(string text, Behavior<TIn, TOut> behavior, TIn input, out TOut output)
        {
            output = _run.Execute("Then", text, null, behavior, input);
            return this;
        }

        [Step(StepKind.Then)]
        public ThenStage Then<T1, T2, TOut>(string text, Behavior<(T1, T2), TOut> behavior, T1 input1, T2 input2)
        {
            _run.Execute("Then", text, null, behavior, (input1, input2));
            return this;
        }

        [Step(StepKind.Then)]
        public ThenStage Then<T1, T2, TOut>(string text, Behavior<(T1, T2), TOut> behavior, T1 input1, T2 input2, out TOut output)
        {
            output = _run.Execute("Then", text, null, behavior, (input1, input2));
            return this;
        }

        [Step(StepKind.Then)]
        public ThenStage Then<T1, T2, T3, TOut>(string text, Behavior<(T1, T2, T3), TOut> behavior, T1 input1, T2 input2, T3 input3)
        {
            _run.Execute("Then", text, null, behavior, (input1, input2, input3));
            return this;
        }

        [Step(StepKind.Then)]
        public ThenStage Then<T1, T2, T3, TOut>(string text, Behavior<(T1, T2, T3), TOut> behavior, T1 input1, T2 input2, T3 input3, out TOut output)
        {
            output = _run.Execute("Then", text, null, behavior, (input1, input2, input3));
            return this;
        }

        [Step(StepKind.Then)]
        public ThenStage Then<T1, T2, T3, T4, TOut>(string text, Behavior<(T1, T2, T3, T4), TOut> behavior, T1 input1, T2 input2, T3 input3, T4 input4)
        {
            _run.Execute("Then", text, null, behavior, (input1, input2, input3, input4));
            return this;
        }

        [Step(StepKind.Then)]
        public ThenStage Then<T1, T2, T3, T4, TOut>(string text, Behavior<(T1, T2, T3, T4), TOut> behavior, T1 input1, T2 input2, T3 input3, T4 input4, out TOut output)
        {
            output = _run.Execute("Then", text, null, behavior, (input1, input2, input3, input4));
            return this;
        }

        [Step(StepKind.Then)]
        public ThenStage Then<T1, T2, T3, T4, T5, TOut>(string text, Behavior<(T1, T2, T3, T4, T5), TOut> behavior, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5)
        {
            _run.Execute("Then", text, null, behavior, (input1, input2, input3, input4, input5));
            return this;
        }

        [Step(StepKind.Then)]
        public ThenStage Then<T1, T2, T3, T4, T5, TOut>(string text, Behavior<(T1, T2, T3, T4, T5), TOut> behavior, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5, out TOut output)
        {
            output = _run.Execute("Then", text, null, behavior, (input1, input2, input3, input4, input5));
            return this;
        }

        [Step(StepKind.Then)]
        public ThenStage Then<T1, T2, T3, T4, T5, T6, TOut>(string text, Behavior<(T1, T2, T3, T4, T5, T6), TOut> behavior, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5, T6 input6)
        {
            _run.Execute("Then", text, null, behavior, (input1, input2, input3, input4, input5, input6));
            return this;
        }

        [Step(StepKind.Then)]
        public ThenStage Then<T1, T2, T3, T4, T5, T6, TOut>(string text, Behavior<(T1, T2, T3, T4, T5, T6), TOut> behavior, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5, T6 input6, out TOut output)
        {
            output = _run.Execute("Then", text, null, behavior, (input1, input2, input3, input4, input5, input6));
            return this;
        }

        [Step(StepKind.Then)]
        public ThenStage Then<T1, T2, T3, T4, T5, T6, T7, TOut>(string text, Behavior<(T1, T2, T3, T4, T5, T6, T7), TOut> behavior, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5, T6 input6, T7 input7)
        {
            _run.Execute("Then", text, null, behavior, (input1, input2, input3, input4, input5, input6, input7));
            return this;
        }

        [Step(StepKind.Then)]
        public ThenStage Then<T1, T2, T3, T4, T5, T6, T7, TOut>(string text, Behavior<(T1, T2, T3, T4, T5, T6, T7), TOut> behavior, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5, T6 input6, T7 input7, out TOut output)
        {
            output = _run.Execute("Then", text, null, behavior, (input1, input2, input3, input4, input5, input6, input7));
            return this;
        }

        [Step(StepKind.Same)]
        public ThenStage And<TOut>(string text, Behavior<Nothing, TOut> behavior)
        {
            _run.Execute("And", text, null, behavior, default(Nothing));
            return this;
        }

        [Step(StepKind.Same)]
        public ThenStage And<TOut>(string text, Behavior<Nothing, TOut> behavior, out TOut output)
        {
            output = _run.Execute("And", text, null, behavior, default(Nothing));
            return this;
        }

        [Step(StepKind.Same)]
        public ThenStage And<TIn, TOut>(string text, Behavior<TIn, TOut> behavior, TIn input)
        {
            _run.Execute("And", text, null, behavior, input);
            return this;
        }

        [Step(StepKind.Same)]
        public ThenStage And<TIn, TOut>(string text, Behavior<TIn, TOut> behavior, TIn input, out TOut output)
        {
            output = _run.Execute("And", text, null, behavior, input);
            return this;
        }

        [Step(StepKind.Same)]
        public ThenStage And<T1, T2, TOut>(string text, Behavior<(T1, T2), TOut> behavior, T1 input1, T2 input2)
        {
            _run.Execute("And", text, null, behavior, (input1, input2));
            return this;
        }

        [Step(StepKind.Same)]
        public ThenStage And<T1, T2, TOut>(string text, Behavior<(T1, T2), TOut> behavior, T1 input1, T2 input2, out TOut output)
        {
            output = _run.Execute("And", text, null, behavior, (input1, input2));
            return this;
        }

        [Step(StepKind.Same)]
        public ThenStage And<T1, T2, T3, TOut>(string text, Behavior<(T1, T2, T3), TOut> behavior, T1 input1, T2 input2, T3 input3)
        {
            _run.Execute("And", text, null, behavior, (input1, input2, input3));
            return this;
        }

        [Step(StepKind.Same)]
        public ThenStage And<T1, T2, T3, TOut>(string text, Behavior<(T1, T2, T3), TOut> behavior, T1 input1, T2 input2, T3 input3, out TOut output)
        {
            output = _run.Execute("And", text, null, behavior, (input1, input2, input3));
            return this;
        }

        [Step(StepKind.Same)]
        public ThenStage And<T1, T2, T3, T4, TOut>(string text, Behavior<(T1, T2, T3, T4), TOut> behavior, T1 input1, T2 input2, T3 input3, T4 input4)
        {
            _run.Execute("And", text, null, behavior, (input1, input2, input3, input4));
            return this;
        }

        [Step(StepKind.Same)]
        public ThenStage And<T1, T2, T3, T4, TOut>(string text, Behavior<(T1, T2, T3, T4), TOut> behavior, T1 input1, T2 input2, T3 input3, T4 input4, out TOut output)
        {
            output = _run.Execute("And", text, null, behavior, (input1, input2, input3, input4));
            return this;
        }

        [Step(StepKind.Same)]
        public ThenStage And<T1, T2, T3, T4, T5, TOut>(string text, Behavior<(T1, T2, T3, T4, T5), TOut> behavior, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5)
        {
            _run.Execute("And", text, null, behavior, (input1, input2, input3, input4, input5));
            return this;
        }

        [Step(StepKind.Same)]
        public ThenStage And<T1, T2, T3, T4, T5, TOut>(string text, Behavior<(T1, T2, T3, T4, T5), TOut> behavior, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5, out TOut output)
        {
            output = _run.Execute("And", text, null, behavior, (input1, input2, input3, input4, input5));
            return this;
        }

        [Step(StepKind.Same)]
        public ThenStage And<T1, T2, T3, T4, T5, T6, TOut>(string text, Behavior<(T1, T2, T3, T4, T5, T6), TOut> behavior, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5, T6 input6)
        {
            _run.Execute("And", text, null, behavior, (input1, input2, input3, input4, input5, input6));
            return this;
        }

        [Step(StepKind.Same)]
        public ThenStage And<T1, T2, T3, T4, T5, T6, TOut>(string text, Behavior<(T1, T2, T3, T4, T5, T6), TOut> behavior, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5, T6 input6, out TOut output)
        {
            output = _run.Execute("And", text, null, behavior, (input1, input2, input3, input4, input5, input6));
            return this;
        }

        [Step(StepKind.Same)]
        public ThenStage And<T1, T2, T3, T4, T5, T6, T7, TOut>(string text, Behavior<(T1, T2, T3, T4, T5, T6, T7), TOut> behavior, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5, T6 input6, T7 input7)
        {
            _run.Execute("And", text, null, behavior, (input1, input2, input3, input4, input5, input6, input7));
            return this;
        }

        [Step(StepKind.Same)]
        public ThenStage And<T1, T2, T3, T4, T5, T6, T7, TOut>(string text, Behavior<(T1, T2, T3, T4, T5, T6, T7), TOut> behavior, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5, T6 input6, T7 input7, out TOut output)
        {
            output = _run.Execute("And", text, null, behavior, (input1, input2, input3, input4, input5, input6, input7));
            return this;
        }

        /// <summary>Runs the behavior of the rule. An error is kept for the ThenThrows after it.</summary>
        [Step(StepKind.When)]
        public WhenStage When(string text, TInput input)
        {
            _run.Attempt(text, input);
            return new(_run);
        }

        /// <summary>Runs the behavior of the rule, which must succeed.</summary>
        [Step(StepKind.When)]
        public WhenWithOutputStage When(string text, TInput input, out TOutput output)
        {
            output = _run.Act(text, input);
            return new(_run);
        }

        /// <summary>A scenario is a test: the test method returns it. Every step has run by now.</summary>
        public static implicit operator Task(ThenStage _) => Task.CompletedTask;
    }
}
