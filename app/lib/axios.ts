
import axios from "axios";

export const api = axios.create({
    baseURL: "/",
    timeout: 15000,
});


// import axios from "axios";

// export const api = axios.create({
//   baseURL: process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000",
//   timeout: 15000,
// });