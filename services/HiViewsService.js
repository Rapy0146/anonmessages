const axios = require('axios');

class HiViews {
  /**
   * Создает экземпляр HiViews.
   * @param {Object} options - Настройки.
   * @param {string} options.token - Токен авторизации.
   * @param {string} [options.baseURL] - Базовый URL для запросов.
   */
  constructor(options) {
    if (!options || !options.token) {
      throw new Error('Token is required in options');
    }

    this.options = options;

    // Создаем экземпляр axios с предустановленными настройками
    this.axiosInstance = axios.create({
      baseURL: options.baseURL || 'https://hiviews.net/',
      headers: {
        Authorization: options.token,
        'Content-Type': 'application/json',
      },
      timeout: options.timeout || 500, // Можно настроить таймаут
    });

    // Добавляем интерсепторы для логирования запросов и ответов
    this.axiosInstance.interceptors.request.use(
      (config) => {
        return config;
      },
      (error) => {
        return Promise.reject(error);
      }
    );

    this.axiosInstance.interceptors.response.use(
      (response) => {
        return response;
      },
      (error) => {
        if (error.response) {

        } else {
        }
        return Promise.reject(error);
      }
    );
  }

  /**
   * Выполняет HTTP-запрос к API HiViews.
   * @param {string} method - Метод API.
   * @param {Object} [params={}] - Параметры запроса.
   * @returns {Promise<any>} Ответ от API.
   */
  async request(method, params = {}) {
    try {
      const response = await this.axiosInstance.post(method, params);
      return response.data;
    } catch (error) {
      if (error.response) {

      } else {
      }
      throw new Error(`HiViews API error in ${method}: ${error.message}`);
    }
  }

  /**
   * Отправляет сообщение через API HiViews.
   * @param {Object} options - Параметры сообщения.
   * @returns {Promise<any>} Ответ от API.
   */
  async sendMessage(options) {
    if (!options) {
      throw new Error('Options are required to send a message');
    }
    const response = await this.request('sendMessage', options);
    await this.sleep(500); // Добавляем задержку после успешного выполнения запроса
    return response;
  }

  /**
   * Задержка на указанное количество миллисекунд.
   * @param {number} ms - Количество миллисекунд.
   * @returns {Promise<void>}
   */
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // Добавьте дополнительные методы API здесь
}

module.exports = HiViews;