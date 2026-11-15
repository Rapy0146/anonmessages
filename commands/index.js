const startCommand = require('./user/start');
const getQuestions = require('./user/getQuestions');
const inviteFriends = require('./user/inviteFriends');
const addBotToChat = require('./user/addBotToChat');
const userStatistics = require('./user/userStatistics');
const askQuestion = require('./user/askQuestion');
const adminCommand = require("./admin/admin");
const buyCommand = require("./user/buy");

const mailingCommand = require("./admin/ads/mailing");
const mailingMenuCommand = require("./admin/ads/mailingMenu");
const statisticsCommand = require("./admin/statistics");
const exportCommand = require("./admin/exportMenu");
const refCommand = require("./admin/ref");
module.exports = {
    start: startCommand,
    getQuestions: getQuestions,
    inviteFriends: inviteFriends,
    addBotToChat: addBotToChat,
    userStatistics: userStatistics,
    askQuestion: askQuestion,
    admin: adminCommand,
    mailing: mailingCommand,
    mailingMenu: mailingMenuCommand,
    statistics: statisticsCommand,
    exportMenu: exportCommand,
    buy: buyCommand,
    ref: refCommand
};
