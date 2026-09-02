import { runExperimentPlannerV2Benchmark } from "../../lib/experiment-planner/v2";
import { plannerV2Scenarios } from "./scenarios";

export function runDefaultPlannerV2Benchmark() {
  return runExperimentPlannerV2Benchmark(plannerV2Scenarios);
}
