namespace BddToolkit;

// Natural inputs: a behavior with several inputs takes them as plain arguments, not as a tuple,
// and a behavior without input takes none. One set of overloads for each number of inputs.
public static class InputsSyntax
{
    extension<TSubject, TOutput>(RuleScenario<TSubject, Nothing, TOutput> scenario)
    {
        public RuleScenario<TSubject, Nothing, TOutput> When(string name) => scenario.When(name, default(Nothing));

        public RuleScenario<TSubject, Nothing, TOutput> When(string name, out TOutput output) =>
            scenario.When(name, default(Nothing), out output);
    }

    extension<TSubject, T1, T2, TOutput>(RuleScenario<TSubject, (T1, T2), TOutput> scenario)
    {
        public RuleScenario<TSubject, (T1, T2), TOutput> When(string name, T1 input1, T2 input2) =>
            scenario.When(name, (input1, input2));

        public RuleScenario<TSubject, (T1, T2), TOutput> When(string name, T1 input1, T2 input2, out TOutput output) =>
            scenario.When(name, (input1, input2), out output);
    }

    extension<TSubject, T1, T2, T3, TOutput>(RuleScenario<TSubject, (T1, T2, T3), TOutput> scenario)
    {
        public RuleScenario<TSubject, (T1, T2, T3), TOutput> When(string name, T1 input1, T2 input2, T3 input3) =>
            scenario.When(name, (input1, input2, input3));

        public RuleScenario<TSubject, (T1, T2, T3), TOutput> When(string name, T1 input1, T2 input2, T3 input3, out TOutput output) =>
            scenario.When(name, (input1, input2, input3), out output);
    }

    extension<TSubject, TInput, TOutput>(RuleScenario<TSubject, TInput, TOutput> scenario)
    {
        public RuleScenario<TSubject, TInput, TOutput> Given<TOn, TOut>(string name, Behavior<TOn, Nothing, TOut> behavior) =>
            scenario.Given(name, behavior, default(Nothing));
        public RuleScenario<TSubject, TInput, TOutput> Given<TOn, TOut>(string name, Behavior<TOn, Nothing, TOut> behavior,
            out TOut output) =>
            scenario.Given(name, behavior, default(Nothing), out output);
        public RuleScenario<TSubject, TInput, TOutput> Given<TOn, T1, T2, TOut>(string name, Behavior<TOn, (T1, T2), TOut> behavior, T1 input1, T2 input2) =>
            scenario.Given(name, behavior, (input1, input2));
        public RuleScenario<TSubject, TInput, TOutput> Given<TOn, T1, T2, TOut>(string name, Behavior<TOn, (T1, T2), TOut> behavior, T1 input1, T2 input2,
            out TOut output) =>
            scenario.Given(name, behavior, (input1, input2), out output);
        public RuleScenario<TSubject, TInput, TOutput> Given<TOn, T1, T2, T3, TOut>(string name, Behavior<TOn, (T1, T2, T3), TOut> behavior, T1 input1, T2 input2, T3 input3) =>
            scenario.Given(name, behavior, (input1, input2, input3));
        public RuleScenario<TSubject, TInput, TOutput> Given<TOn, T1, T2, T3, TOut>(string name, Behavior<TOn, (T1, T2, T3), TOut> behavior, T1 input1, T2 input2, T3 input3,
            out TOut output) =>
            scenario.Given(name, behavior, (input1, input2, input3), out output);
        public RuleScenario<TSubject, TInput, TOutput> And<TOn, TOut>(string name, Behavior<TOn, Nothing, TOut> behavior) =>
            scenario.And(name, behavior, default(Nothing));
        public RuleScenario<TSubject, TInput, TOutput> And<TOn, TOut>(string name, Behavior<TOn, Nothing, TOut> behavior,
            out TOut output) =>
            scenario.And(name, behavior, default(Nothing), out output);
        public RuleScenario<TSubject, TInput, TOutput> And<TOn, T1, T2, TOut>(string name, Behavior<TOn, (T1, T2), TOut> behavior, T1 input1, T2 input2) =>
            scenario.And(name, behavior, (input1, input2));
        public RuleScenario<TSubject, TInput, TOutput> And<TOn, T1, T2, TOut>(string name, Behavior<TOn, (T1, T2), TOut> behavior, T1 input1, T2 input2,
            out TOut output) =>
            scenario.And(name, behavior, (input1, input2), out output);
        public RuleScenario<TSubject, TInput, TOutput> And<TOn, T1, T2, T3, TOut>(string name, Behavior<TOn, (T1, T2, T3), TOut> behavior, T1 input1, T2 input2, T3 input3) =>
            scenario.And(name, behavior, (input1, input2, input3));
        public RuleScenario<TSubject, TInput, TOutput> And<TOn, T1, T2, T3, TOut>(string name, Behavior<TOn, (T1, T2, T3), TOut> behavior, T1 input1, T2 input2, T3 input3,
            out TOut output) =>
            scenario.And(name, behavior, (input1, input2, input3), out output);
        public RuleScenario<TSubject, TInput, TOutput> Then<TOn, TOut>(string name, Behavior<TOn, Nothing, TOut> behavior,
            out TOut output) =>
            scenario.Then(name, behavior, default(Nothing), out output);
        public RuleScenario<TSubject, TInput, TOutput> Then<TOn, T1, T2, TOut>(string name, Behavior<TOn, (T1, T2), TOut> behavior, T1 input1, T2 input2,
            out TOut output) =>
            scenario.Then(name, behavior, (input1, input2), out output);
        public RuleScenario<TSubject, TInput, TOutput> Then<TOn, T1, T2, T3, TOut>(string name, Behavior<TOn, (T1, T2, T3), TOut> behavior, T1 input1, T2 input2, T3 input3,
            out TOut output) =>
            scenario.Then(name, behavior, (input1, input2, input3), out output);
    }

    extension(ProcessScenario scenario)
    {
        public ProcessScenario Given<TOn, TOut>(string name, Actor actor, Behavior<TOn, Nothing, TOut> behavior) =>
            scenario.Given(name, actor, behavior, default(Nothing));
        public ProcessScenario Given<TOn, TOut>(string name, Actor actor, Behavior<TOn, Nothing, TOut> behavior,
            out TOut output) =>
            scenario.Given(name, actor, behavior, default(Nothing), out output);
        public ProcessScenario Given<TOn, T1, T2, TOut>(string name, Actor actor, Behavior<TOn, (T1, T2), TOut> behavior, T1 input1, T2 input2) =>
            scenario.Given(name, actor, behavior, (input1, input2));
        public ProcessScenario Given<TOn, T1, T2, TOut>(string name, Actor actor, Behavior<TOn, (T1, T2), TOut> behavior, T1 input1, T2 input2,
            out TOut output) =>
            scenario.Given(name, actor, behavior, (input1, input2), out output);
        public ProcessScenario Given<TOn, T1, T2, T3, TOut>(string name, Actor actor, Behavior<TOn, (T1, T2, T3), TOut> behavior, T1 input1, T2 input2, T3 input3) =>
            scenario.Given(name, actor, behavior, (input1, input2, input3));
        public ProcessScenario Given<TOn, T1, T2, T3, TOut>(string name, Actor actor, Behavior<TOn, (T1, T2, T3), TOut> behavior, T1 input1, T2 input2, T3 input3,
            out TOut output) =>
            scenario.Given(name, actor, behavior, (input1, input2, input3), out output);
        public ProcessScenario And<TOn, TOut>(string name, Actor actor, Behavior<TOn, Nothing, TOut> behavior) =>
            scenario.And(name, actor, behavior, default(Nothing));
        public ProcessScenario And<TOn, TOut>(string name, Actor actor, Behavior<TOn, Nothing, TOut> behavior,
            out TOut output) =>
            scenario.And(name, actor, behavior, default(Nothing), out output);
        public ProcessScenario And<TOn, T1, T2, TOut>(string name, Actor actor, Behavior<TOn, (T1, T2), TOut> behavior, T1 input1, T2 input2) =>
            scenario.And(name, actor, behavior, (input1, input2));
        public ProcessScenario And<TOn, T1, T2, TOut>(string name, Actor actor, Behavior<TOn, (T1, T2), TOut> behavior, T1 input1, T2 input2,
            out TOut output) =>
            scenario.And(name, actor, behavior, (input1, input2), out output);
        public ProcessScenario And<TOn, T1, T2, T3, TOut>(string name, Actor actor, Behavior<TOn, (T1, T2, T3), TOut> behavior, T1 input1, T2 input2, T3 input3) =>
            scenario.And(name, actor, behavior, (input1, input2, input3));
        public ProcessScenario And<TOn, T1, T2, T3, TOut>(string name, Actor actor, Behavior<TOn, (T1, T2, T3), TOut> behavior, T1 input1, T2 input2, T3 input3,
            out TOut output) =>
            scenario.And(name, actor, behavior, (input1, input2, input3), out output);
        public ProcessScenario When<TOn, TOut>(string name, Actor actor, Behavior<TOn, Nothing, TOut> behavior) =>
            scenario.When(name, actor, behavior, default(Nothing));
        public ProcessScenario When<TOn, TOut>(string name, Actor actor, Behavior<TOn, Nothing, TOut> behavior,
            out TOut output) =>
            scenario.When(name, actor, behavior, default(Nothing), out output);
        public ProcessScenario When<TOn, T1, T2, TOut>(string name, Actor actor, Behavior<TOn, (T1, T2), TOut> behavior, T1 input1, T2 input2) =>
            scenario.When(name, actor, behavior, (input1, input2));
        public ProcessScenario When<TOn, T1, T2, TOut>(string name, Actor actor, Behavior<TOn, (T1, T2), TOut> behavior, T1 input1, T2 input2,
            out TOut output) =>
            scenario.When(name, actor, behavior, (input1, input2), out output);
        public ProcessScenario When<TOn, T1, T2, T3, TOut>(string name, Actor actor, Behavior<TOn, (T1, T2, T3), TOut> behavior, T1 input1, T2 input2, T3 input3) =>
            scenario.When(name, actor, behavior, (input1, input2, input3));
        public ProcessScenario When<TOn, T1, T2, T3, TOut>(string name, Actor actor, Behavior<TOn, (T1, T2, T3), TOut> behavior, T1 input1, T2 input2, T3 input3,
            out TOut output) =>
            scenario.When(name, actor, behavior, (input1, input2, input3), out output);
        public ProcessScenario Then<TOn, TOut>(string name, Actor actor, Behavior<TOn, Nothing, TOut> behavior,
            out TOut output) =>
            scenario.Then(name, actor, behavior, default(Nothing), out output);
        public ProcessScenario Then<TOn, T1, T2, TOut>(string name, Actor actor, Behavior<TOn, (T1, T2), TOut> behavior, T1 input1, T2 input2,
            out TOut output) =>
            scenario.Then(name, actor, behavior, (input1, input2), out output);
        public ProcessScenario Then<TOn, T1, T2, T3, TOut>(string name, Actor actor, Behavior<TOn, (T1, T2, T3), TOut> behavior, T1 input1, T2 input2, T3 input3,
            out TOut output) =>
            scenario.Then(name, actor, behavior, (input1, input2, input3), out output);
    }
}
