// Реестр модулей. Новый модуль: создать папку modules/<имя>/index.js и добавить строку сюда.
import home from './home/index.js';
import tools from './tools/index.js';
import newBuilds from './new-builds/index.js';
import contracts from './contracts/index.js';
import promo from './promo/index.js';
import market from './market/index.js';
import dayPlan from './day-plan/index.js';
import clients from './clients/index.js';
import client from './client/index.js';
import calc from './calc/index.js';
import offers from './offers/index.js';
import profile from './profile/index.js';
import settings from './settings/index.js';
import kanban from './kanban/index.js';
import table from './table/index.js';
import webDash from './web-dash/index.js';
import notifications from './notifications/index.js';
import objects from './objects/index.js';
import object from './object/index.js';
import objectNew from './object-new/index.js';
import integrations from './integrations/index.js';
import login from './login/index.js';
import deals from './deals/index.js';
import funnelSetup from './funnel-setup/index.js';

export const modules = {
  home, tools, 'new-builds': newBuilds, contracts, promo, market, 'day-plan': dayPlan, clients, client, calc, offers, profile, settings,
  kanban, table, 'web-dash': webDash, notifications,
  objects, object, 'object-new': objectNew, integrations, login, deals, 'funnel-setup': funnelSetup
};
