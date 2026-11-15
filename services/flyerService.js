const axios = require('axios');

class Flyer {
    constructor(options) {
        this.options = options;
    }

    async request(method, params = {}) {
        const url = `https://api.flyerservice.io/${method}`;

        const headers = {
            'Content-Type': 'application/json',
        };

        const body = {
            key: this.options.token,
            ...params,
        };

        try {
            const response = await axios.post(url, body, {
                headers
            });
            return response.data;
        } catch (error) {
           // console.log(error)
            throw error;
        }
    }

    async getMe() {
        return this.request('get_me');
    }

    async check(userId, languageCode) {
        if (userId < 0) {
            return true;
        }

        const data = {
            user_id: userId,
            language_code: languageCode,
        };

        try {
            const response = await this.request('check', data);

            if (response.warning || response.error || response.info) {
            }

            if (response.skip && !response.error) {
                // @todo: set in cache
            }

            return response.skip;
        } catch (error) {
            //console.log(error)
            throw error;
        }
    }
}

module.exports = Flyer;