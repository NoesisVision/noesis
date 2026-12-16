using NoesisVision.Annotations.Logical;
using NoesisVision.BddToolkit.Grammar;

namespace NoesisVision.BddToolkit;

public static partial class ManualProcessViaDriver
{
    [ValueObject]
    public readonly struct GivenStage
    {
        private readonly ScenarioRun _run;

        internal GivenStage(ScenarioRun run) => _run = run;

        [Step(StepKind.Given)]
        public GivenStage Given<TOut>(string text, Actor actor, Behavior<Nothing, TOut> behavior)
        {
            _run.Execute("Given", text, actor, behavior, default(Nothing));
            return this;
        }

        [Step(StepKind.Given)]
        public GivenStage Given<TOut>(string text, Actor actor, Behavior<Nothing, TOut> behavior, out TOut output)
        {
            output = _run.Execute("Given", text, actor, behavior, default(Nothing));
            return this;
        }

        [Step(StepKind.Given)]
        public GivenStage Given<TIn, TOut>(string text, Actor actor, Behavior<TIn, TOut> behavior, TIn input)
        {
            _run.Execute("Given", text, actor, behavior, input);
            return this;
        }

        [Step(StepKind.Given)]
        public GivenStage Given<TIn, TOut>(string text, Actor actor, Behavior<TIn, TOut> behavior, TIn input, out TOut output)
        {
            output = _run.Execute("Given", text, actor, behavior, input);
            return this;
        }

        [Step(StepKind.Given)]
        public GivenStage Given<T1, T2, TOut>(string text, Actor actor, Behavior<(T1, T2), TOut> behavior, T1 input1, T2 input2)
        {
            _run.Execute("Given", text, actor, behavior, (input1, input2));
            return this;
        }

        [Step(StepKind.Given)]
        public GivenStage Given<T1, T2, TOut>(string text, Actor actor, Behavior<(T1, T2), TOut> behavior, T1 input1, T2 input2, out TOut output)
        {
            output = _run.Execute("Given", text, actor, behavior, (input1, input2));
            return this;
        }

        [Step(StepKind.Given)]
        public GivenStage Given<T1, T2, T3, TOut>(string text, Actor actor, Behavior<(T1, T2, T3), TOut> behavior, T1 input1, T2 input2, T3 input3)
        {
            _run.Execute("Given", text, actor, behavior, (input1, input2, input3));
            return this;
        }

        [Step(StepKind.Given)]
        public GivenStage Given<T1, T2, T3, TOut>(string text, Actor actor, Behavior<(T1, T2, T3), TOut> behavior, T1 input1, T2 input2, T3 input3, out TOut output)
        {
            output = _run.Execute("Given", text, actor, behavior, (input1, input2, input3));
            return this;
        }

        [Step(StepKind.Given)]
        public GivenStage Given<T1, T2, T3, T4, TOut>(string text, Actor actor, Behavior<(T1, T2, T3, T4), TOut> behavior, T1 input1, T2 input2, T3 input3, T4 input4)
        {
            _run.Execute("Given", text, actor, behavior, (input1, input2, input3, input4));
            return this;
        }

        [Step(StepKind.Given)]
        public GivenStage Given<T1, T2, T3, T4, TOut>(string text, Actor actor, Behavior<(T1, T2, T3, T4), TOut> behavior, T1 input1, T2 input2, T3 input3, T4 input4, out TOut output)
        {
            output = _run.Execute("Given", text, actor, behavior, (input1, input2, input3, input4));
            return this;
        }

        [Step(StepKind.Given)]
        public GivenStage Given<T1, T2, T3, T4, T5, TOut>(string text, Actor actor, Behavior<(T1, T2, T3, T4, T5), TOut> behavior, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5)
        {
            _run.Execute("Given", text, actor, behavior, (input1, input2, input3, input4, input5));
            return this;
        }

        [Step(StepKind.Given)]
        public GivenStage Given<T1, T2, T3, T4, T5, TOut>(string text, Actor actor, Behavior<(T1, T2, T3, T4, T5), TOut> behavior, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5, out TOut output)
        {
            output = _run.Execute("Given", text, actor, behavior, (input1, input2, input3, input4, input5));
            return this;
        }

        [Step(StepKind.Given)]
        public GivenStage Given<T1, T2, T3, T4, T5, T6, TOut>(string text, Actor actor, Behavior<(T1, T2, T3, T4, T5, T6), TOut> behavior, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5, T6 input6)
        {
            _run.Execute("Given", text, actor, behavior, (input1, input2, input3, input4, input5, input6));
            return this;
        }

        [Step(StepKind.Given)]
        public GivenStage Given<T1, T2, T3, T4, T5, T6, TOut>(string text, Actor actor, Behavior<(T1, T2, T3, T4, T5, T6), TOut> behavior, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5, T6 input6, out TOut output)
        {
            output = _run.Execute("Given", text, actor, behavior, (input1, input2, input3, input4, input5, input6));
            return this;
        }

        [Step(StepKind.Given)]
        public GivenStage Given<T1, T2, T3, T4, T5, T6, T7, TOut>(string text, Actor actor, Behavior<(T1, T2, T3, T4, T5, T6, T7), TOut> behavior, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5, T6 input6, T7 input7)
        {
            _run.Execute("Given", text, actor, behavior, (input1, input2, input3, input4, input5, input6, input7));
            return this;
        }

        [Step(StepKind.Given)]
        public GivenStage Given<T1, T2, T3, T4, T5, T6, T7, TOut>(string text, Actor actor, Behavior<(T1, T2, T3, T4, T5, T6, T7), TOut> behavior, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5, T6 input6, T7 input7, out TOut output)
        {
            output = _run.Execute("Given", text, actor, behavior, (input1, input2, input3, input4, input5, input6, input7));
            return this;
        }

        [Step(StepKind.Same)]
        public GivenStage And<TOut>(string text, Actor actor, Behavior<Nothing, TOut> behavior)
        {
            _run.Execute("And", text, actor, behavior, default(Nothing));
            return this;
        }

        [Step(StepKind.Same)]
        public GivenStage And<TOut>(string text, Actor actor, Behavior<Nothing, TOut> behavior, out TOut output)
        {
            output = _run.Execute("And", text, actor, behavior, default(Nothing));
            return this;
        }

        [Step(StepKind.Same)]
        public GivenStage And<TIn, TOut>(string text, Actor actor, Behavior<TIn, TOut> behavior, TIn input)
        {
            _run.Execute("And", text, actor, behavior, input);
            return this;
        }

        [Step(StepKind.Same)]
        public GivenStage And<TIn, TOut>(string text, Actor actor, Behavior<TIn, TOut> behavior, TIn input, out TOut output)
        {
            output = _run.Execute("And", text, actor, behavior, input);
            return this;
        }

        [Step(StepKind.Same)]
        public GivenStage And<T1, T2, TOut>(string text, Actor actor, Behavior<(T1, T2), TOut> behavior, T1 input1, T2 input2)
        {
            _run.Execute("And", text, actor, behavior, (input1, input2));
            return this;
        }

        [Step(StepKind.Same)]
        public GivenStage And<T1, T2, TOut>(string text, Actor actor, Behavior<(T1, T2), TOut> behavior, T1 input1, T2 input2, out TOut output)
        {
            output = _run.Execute("And", text, actor, behavior, (input1, input2));
            return this;
        }

        [Step(StepKind.Same)]
        public GivenStage And<T1, T2, T3, TOut>(string text, Actor actor, Behavior<(T1, T2, T3), TOut> behavior, T1 input1, T2 input2, T3 input3)
        {
            _run.Execute("And", text, actor, behavior, (input1, input2, input3));
            return this;
        }

        [Step(StepKind.Same)]
        public GivenStage And<T1, T2, T3, TOut>(string text, Actor actor, Behavior<(T1, T2, T3), TOut> behavior, T1 input1, T2 input2, T3 input3, out TOut output)
        {
            output = _run.Execute("And", text, actor, behavior, (input1, input2, input3));
            return this;
        }

        [Step(StepKind.Same)]
        public GivenStage And<T1, T2, T3, T4, TOut>(string text, Actor actor, Behavior<(T1, T2, T3, T4), TOut> behavior, T1 input1, T2 input2, T3 input3, T4 input4)
        {
            _run.Execute("And", text, actor, behavior, (input1, input2, input3, input4));
            return this;
        }

        [Step(StepKind.Same)]
        public GivenStage And<T1, T2, T3, T4, TOut>(string text, Actor actor, Behavior<(T1, T2, T3, T4), TOut> behavior, T1 input1, T2 input2, T3 input3, T4 input4, out TOut output)
        {
            output = _run.Execute("And", text, actor, behavior, (input1, input2, input3, input4));
            return this;
        }

        [Step(StepKind.Same)]
        public GivenStage And<T1, T2, T3, T4, T5, TOut>(string text, Actor actor, Behavior<(T1, T2, T3, T4, T5), TOut> behavior, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5)
        {
            _run.Execute("And", text, actor, behavior, (input1, input2, input3, input4, input5));
            return this;
        }

        [Step(StepKind.Same)]
        public GivenStage And<T1, T2, T3, T4, T5, TOut>(string text, Actor actor, Behavior<(T1, T2, T3, T4, T5), TOut> behavior, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5, out TOut output)
        {
            output = _run.Execute("And", text, actor, behavior, (input1, input2, input3, input4, input5));
            return this;
        }

        [Step(StepKind.Same)]
        public GivenStage And<T1, T2, T3, T4, T5, T6, TOut>(string text, Actor actor, Behavior<(T1, T2, T3, T4, T5, T6), TOut> behavior, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5, T6 input6)
        {
            _run.Execute("And", text, actor, behavior, (input1, input2, input3, input4, input5, input6));
            return this;
        }

        [Step(StepKind.Same)]
        public GivenStage And<T1, T2, T3, T4, T5, T6, TOut>(string text, Actor actor, Behavior<(T1, T2, T3, T4, T5, T6), TOut> behavior, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5, T6 input6, out TOut output)
        {
            output = _run.Execute("And", text, actor, behavior, (input1, input2, input3, input4, input5, input6));
            return this;
        }

        [Step(StepKind.Same)]
        public GivenStage And<T1, T2, T3, T4, T5, T6, T7, TOut>(string text, Actor actor, Behavior<(T1, T2, T3, T4, T5, T6, T7), TOut> behavior, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5, T6 input6, T7 input7)
        {
            _run.Execute("And", text, actor, behavior, (input1, input2, input3, input4, input5, input6, input7));
            return this;
        }

        [Step(StepKind.Same)]
        public GivenStage And<T1, T2, T3, T4, T5, T6, T7, TOut>(string text, Actor actor, Behavior<(T1, T2, T3, T4, T5, T6, T7), TOut> behavior, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5, T6 input6, T7 input7, out TOut output)
        {
            output = _run.Execute("And", text, actor, behavior, (input1, input2, input3, input4, input5, input6, input7));
            return this;
        }

        [Step(StepKind.When)]
        public WhenStage When<TOut>(string text, Actor actor, Behavior<Nothing, TOut> behavior)
        {
            _run.Attempt("When", text, actor, behavior, default(Nothing));
            return new(_run);
        }

        [Step(StepKind.When)]
        public WhenWithOutputStage When<TOut>(string text, Actor actor, Behavior<Nothing, TOut> behavior, out TOut output)
        {
            output = _run.Act("When", text, actor, behavior, default(Nothing));
            return new(_run);
        }

        [Step(StepKind.When)]
        public WhenStage When<TIn, TOut>(string text, Actor actor, Behavior<TIn, TOut> behavior, TIn input)
        {
            _run.Attempt("When", text, actor, behavior, input);
            return new(_run);
        }

        [Step(StepKind.When)]
        public WhenWithOutputStage When<TIn, TOut>(string text, Actor actor, Behavior<TIn, TOut> behavior, TIn input, out TOut output)
        {
            output = _run.Act("When", text, actor, behavior, input);
            return new(_run);
        }

        [Step(StepKind.When)]
        public WhenStage When<T1, T2, TOut>(string text, Actor actor, Behavior<(T1, T2), TOut> behavior, T1 input1, T2 input2)
        {
            _run.Attempt("When", text, actor, behavior, (input1, input2));
            return new(_run);
        }

        [Step(StepKind.When)]
        public WhenWithOutputStage When<T1, T2, TOut>(string text, Actor actor, Behavior<(T1, T2), TOut> behavior, T1 input1, T2 input2, out TOut output)
        {
            output = _run.Act("When", text, actor, behavior, (input1, input2));
            return new(_run);
        }

        [Step(StepKind.When)]
        public WhenStage When<T1, T2, T3, TOut>(string text, Actor actor, Behavior<(T1, T2, T3), TOut> behavior, T1 input1, T2 input2, T3 input3)
        {
            _run.Attempt("When", text, actor, behavior, (input1, input2, input3));
            return new(_run);
        }

        [Step(StepKind.When)]
        public WhenWithOutputStage When<T1, T2, T3, TOut>(string text, Actor actor, Behavior<(T1, T2, T3), TOut> behavior, T1 input1, T2 input2, T3 input3, out TOut output)
        {
            output = _run.Act("When", text, actor, behavior, (input1, input2, input3));
            return new(_run);
        }

        [Step(StepKind.When)]
        public WhenStage When<T1, T2, T3, T4, TOut>(string text, Actor actor, Behavior<(T1, T2, T3, T4), TOut> behavior, T1 input1, T2 input2, T3 input3, T4 input4)
        {
            _run.Attempt("When", text, actor, behavior, (input1, input2, input3, input4));
            return new(_run);
        }

        [Step(StepKind.When)]
        public WhenWithOutputStage When<T1, T2, T3, T4, TOut>(string text, Actor actor, Behavior<(T1, T2, T3, T4), TOut> behavior, T1 input1, T2 input2, T3 input3, T4 input4, out TOut output)
        {
            output = _run.Act("When", text, actor, behavior, (input1, input2, input3, input4));
            return new(_run);
        }

        [Step(StepKind.When)]
        public WhenStage When<T1, T2, T3, T4, T5, TOut>(string text, Actor actor, Behavior<(T1, T2, T3, T4, T5), TOut> behavior, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5)
        {
            _run.Attempt("When", text, actor, behavior, (input1, input2, input3, input4, input5));
            return new(_run);
        }

        [Step(StepKind.When)]
        public WhenWithOutputStage When<T1, T2, T3, T4, T5, TOut>(string text, Actor actor, Behavior<(T1, T2, T3, T4, T5), TOut> behavior, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5, out TOut output)
        {
            output = _run.Act("When", text, actor, behavior, (input1, input2, input3, input4, input5));
            return new(_run);
        }

        [Step(StepKind.When)]
        public WhenStage When<T1, T2, T3, T4, T5, T6, TOut>(string text, Actor actor, Behavior<(T1, T2, T3, T4, T5, T6), TOut> behavior, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5, T6 input6)
        {
            _run.Attempt("When", text, actor, behavior, (input1, input2, input3, input4, input5, input6));
            return new(_run);
        }

        [Step(StepKind.When)]
        public WhenWithOutputStage When<T1, T2, T3, T4, T5, T6, TOut>(string text, Actor actor, Behavior<(T1, T2, T3, T4, T5, T6), TOut> behavior, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5, T6 input6, out TOut output)
        {
            output = _run.Act("When", text, actor, behavior, (input1, input2, input3, input4, input5, input6));
            return new(_run);
        }

        [Step(StepKind.When)]
        public WhenStage When<T1, T2, T3, T4, T5, T6, T7, TOut>(string text, Actor actor, Behavior<(T1, T2, T3, T4, T5, T6, T7), TOut> behavior, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5, T6 input6, T7 input7)
        {
            _run.Attempt("When", text, actor, behavior, (input1, input2, input3, input4, input5, input6, input7));
            return new(_run);
        }

        [Step(StepKind.When)]
        public WhenWithOutputStage When<T1, T2, T3, T4, T5, T6, T7, TOut>(string text, Actor actor, Behavior<(T1, T2, T3, T4, T5, T6, T7), TOut> behavior, T1 input1, T2 input2, T3 input3, T4 input4, T5 input5, T6 input6, T7 input7, out TOut output)
        {
            output = _run.Act("When", text, actor, behavior, (input1, input2, input3, input4, input5, input6, input7));
            return new(_run);
        }
    }
}
