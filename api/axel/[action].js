// Roteador único - APIs AXEL/IA (limite Hobby: 12 serverless functions)

import morningBrief from '../_lib/handlers/axel/morning-brief.js';
import orchestrateTasks from '../_lib/handlers/axel/orchestrate-tasks.js';
import taskEstimate from '../_lib/handlers/axel/task-estimate.js';
import ingestEmail from '../_lib/handlers/axel/ingest-email.js';
import ingestTasks from '../_lib/handlers/axel/ingest-tasks.js';
import estimateProtein from '../_lib/handlers/axel/estimate-protein.js';
import estimateFoodKcal from '../_lib/handlers/axel/estimate-food-kcal.js';
import processEvent from '../_lib/handlers/axel/process-event.js';
import financeCoach from '../_lib/handlers/axel/finance-coach.js';
import financePlan from '../_lib/handlers/axel/finance-plan.js';
import financePurchaseCheck from '../_lib/handlers/axel/finance-purchase-check.js';
import fetchNews from '../_lib/handlers/axel/fetch-news.js';
import generateGreeting from '../_lib/handlers/axel/generate-greeting.js';
import adminUsers from '../_lib/handlers/axel/admin-users.js';
import todayVerdict from '../_lib/handlers/axel/today-verdict.js';
import weeklyDigestTest from '../_lib/handlers/axel/weekly-digest-test.js';
import accountDelete from '../_lib/handlers/axel/account-delete.js';
import moodWeekReport from '../_lib/handlers/axel/mood-week-report.js';
import parseTaskPrompt from '../_lib/handlers/axel/parse-task-prompt.js';
import classifyDump from '../_lib/handlers/axel/classify-dump.js';
import sharedGoalCheer from '../_lib/handlers/axel/shared-goal-cheer.js';
import leaguePot from '../_lib/handlers/axel/league-pot.js';
import diarioExtrair from '../_lib/handlers/axel/diario-extrair.js';
import { withUser } from '../_lib/withUser.js';

const ROUTES = {
  'morning-brief': withUser(morningBrief, { route: 'morning-brief', limit: 60 }),
  'orchestrate-tasks': orchestrateTasks,
  'task-estimate': withUser(taskEstimate, { route: 'task-estimate', limit: 120 }),
  'ingest-email': ingestEmail,
  'ingest-tasks': ingestTasks,
  'estimate-protein': withUser(estimateProtein, { route: 'estimate-protein', limit: 60 }),
  'estimate-food-kcal': estimateFoodKcal,
  'process-event': withUser(processEvent, { route: 'process-event', limit: 120 }),
  'finance-coach': withUser(financeCoach, { route: 'finance-coach', limit: 40 }),
  'finance-plan': withUser(financePlan, { route: 'finance-plan', limit: 60 }),
  'finance-purchase-check': withUser(financePurchaseCheck, { route: 'finance-purchase-check', limit: 40 }),
  'fetch-news': withUser(fetchNews, { route: 'fetch-news', limit: 30, methods: 'GET, OPTIONS' }),
  'generate-greeting': withUser(generateGreeting, { route: 'generate-greeting', limit: 30 }),
  'admin-users': adminUsers,
  'today-verdict': withUser(todayVerdict, { route: 'today-verdict', limit: 40 }),
  'weekly-digest-test': weeklyDigestTest,
  'account-delete': accountDelete,
  'mood-week-report': withUser(moodWeekReport, { route: 'mood-week-report', limit: 20 }),
  'parse-task-prompt': parseTaskPrompt,
  'classify-dump': classifyDump,
  'shared-goal-cheer': sharedGoalCheer,
  'league-pot': leaguePot,
  'diario-extrair': diarioExtrair,
};

function pickQuery(value)
{
  if (Array.isArray(value)) return value[0];
  return value;
}

export default async function handler(req, res)
{
  const action = pickQuery(req.query.action);
  const route = ROUTES[action];

  if (!route)
  {
    return res.status(404).json({ error: 'Rota AXEL não encontrada' });
  }

  return route(req, res);
}
