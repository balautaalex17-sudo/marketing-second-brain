import { foundationHealthCheck } from "./foundation-health-check";
import { productBrainWebsiteIngestion } from "./product-brain-website";
import { judgmentTasks, creativeTasks, taskRecovery } from "./creative-judgment";
import { researchMissions, researchRefresh } from "./research-engine";

export const inngestFunctions = [
  foundationHealthCheck,
  productBrainWebsiteIngestion,
  judgmentTasks,
  creativeTasks,
  taskRecovery,
  researchMissions,
  researchRefresh,
];
