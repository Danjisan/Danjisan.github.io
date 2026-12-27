import { useNavigate } from "react-router-dom";
import FasoleIntro from "./FasoleIntro";

/** Intro-ul singur, doar la `npm run dev`, la /proba/gradina. `?t=8` arată secunda 8, pe loc. */
export default function GardenProbe() {
  const navigate = useNavigate();
  const still = new URLSearchParams(window.location.search).get("t");
  const leave = () => navigate("/lectii");
  return <FasoleIntro still={still === null ? undefined : Number(still)} onStart={leave} onPlant={leave} onExit={leave} />;
}
