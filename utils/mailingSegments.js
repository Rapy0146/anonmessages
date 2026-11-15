const { Op } = require('sequelize');

const MAILING_SEGMENTS = {
    ALL: 'all_alive',
    PREMIUM: 'premium_only',
    NON_PREMIUM: 'non_premium',
    ACTIVE_7D: 'active_7d',
    INACTIVE_7D: 'inactive_7d',
};

const SEGMENT_LABELS = {
    [MAILING_SEGMENTS.ALL]: 'Все живые',
    [MAILING_SEGMENTS.PREMIUM]: 'Премиум',
    [MAILING_SEGMENTS.NON_PREMIUM]: 'Без премиума',
    [MAILING_SEGMENTS.ACTIVE_7D]: 'Активные 7д',
    [MAILING_SEGMENTS.INACTIVE_7D]: 'Неактивные 7д',
};

function buildMailingWhere(languageCodes = [], segment = MAILING_SEGMENTS.ALL, now = new Date()) {
    const where = {
        alive: true,
    };

    if (languageCodes.length > 0) {
        where.languageCode = { [Op.in]: languageCodes };
    }

    const activeFrom = new Date(now);
    activeFrom.setDate(activeFrom.getDate() - 7);

    switch (segment) {
        case MAILING_SEGMENTS.PREMIUM:
            where.subscription = { [Op.gt]: now };
            break;
        case MAILING_SEGMENTS.NON_PREMIUM:
            where.subscription = { [Op.lte]: now };
            break;
        case MAILING_SEGMENTS.ACTIVE_7D:
            where.lastSeen = { [Op.gte]: activeFrom };
            break;
        case MAILING_SEGMENTS.INACTIVE_7D:
            where.lastSeen = { [Op.lt]: activeFrom };
            break;
        default:
            break;
    }

    return where;
}

module.exports = {
    MAILING_SEGMENTS,
    SEGMENT_LABELS,
    buildMailingWhere,
};
