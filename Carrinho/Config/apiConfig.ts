const URL_PADRAO = "https://loja-api-wheat.vercel.app";

export const API_URL = (
  process.env.EXPO_PUBLIC_API_URL?.trim() || URL_PADRAO
).replace(/\/+$/, "");

export const API_RENDER = /onrender\.com$/i.test(API_URL);

export const API_KEY = process.env.EXPO_PUBLIC_API_KEY?.trim() ?? "";
