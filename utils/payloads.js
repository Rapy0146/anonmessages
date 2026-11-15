const { CallbackDataBuilder } = require('@puregram/callback-data')

const QuestionPayload = CallbackDataBuilder.create('user').number('user_id');

module.exports = {
    QuestionPayload
};