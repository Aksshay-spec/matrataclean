//src/App.tsx
import { useRoutes } from "react-router-dom";
import { routes } from "./routes";

export default function App() {
  console.log("APP RENDER", new Date().toLocaleTimeString());
  const element = useRoutes(routes);
  return element;
}

// export default function App() {
//   return (
//     <div className="min-h-screen bg-gray-100 flex items-center justify-center">
//       <div className="w-[500px] rounded-xl border-4 border-red-600 bg-white p-10 shadow-2xl">
//         <h1 className="mb-6 text-center text-4xl font-bold text-red-600">
//           Tailwind Test
//         </h1>

//         <button className="w-full rounded-xl bg-red-600 p-4 text-2xl font-bold text-white hover:bg-red-700">
//           Red Button
//         </button>

//         <div className="mt-6 rounded-lg bg-blue-500 p-4 text-center text-white">
//           Blue Box
//         </div>

//         <div className="mt-6 rounded-lg bg-green-500 p-4 text-center text-white">
//           Green Box
//         </div>

//         <div className="mt-6 h-20 w-full rounded-xl bg-yellow-400"></div>
//       </div>
//     </div>
//   );
// }