const apiAdmin = {
  '/v1/admin': {
    target: 'http://127.0.0.1:3002',
  },
};

export default {
  server: { proxy: apiAdmin },
  preview: { proxy: apiAdmin },
};
