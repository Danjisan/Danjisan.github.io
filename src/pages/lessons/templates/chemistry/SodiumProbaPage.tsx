import { useNavigate } from "react-router-dom";
import SodiumExperiment from "./SodiumExperiment";

/** Experimentul singur, fără lecție și fără progres salvat. Doar la `npm run dev`, la /proba/sodiu. */
export default function SodiumProbaPage() {
  const navigate = useNavigate();
  return <SodiumExperiment onExit={() => navigate("/lectii")} />;
}
