import { visaWorkflow } from '../data/edu/visa';
import { arrivalWorkflow } from '../data/edu/arrival';
import { renewalWorkflow } from '../data/edu/renewal';
import { applicationWorkflow } from '../data/edu/application';
import { scholarshipWorkflow } from '../data/edu/scholarship';
import { policyWorkflow } from '../data/edu/policy';
import { exitWorkflow } from '../data/edu/exit';
import type { WorkflowTopic } from '../data/edu/workflow';

/** Guide topics by URL slug; shared by the /edu/:slug page and the prerender route list. */
export const EDU_TOPICS: Record<string, WorkflowTopic> = {
  visa: visaWorkflow,
  arrival: arrivalWorkflow,
  renewal: renewalWorkflow,
  application: applicationWorkflow,
  scholarship: scholarshipWorkflow,
  policy: policyWorkflow,
  exit: exitWorkflow,
};
