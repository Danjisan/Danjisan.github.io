import RoadmapStory from "../components/RoadmapStory";
import { ROADMAP_CHAPTERS } from "../data/roadmap";

export default function RoadmapPage() {
  return (
    <section className="page">
      <h1>Povestea ColabMe</h1>
      <p>
        De unde am plecat, unde suntem și încotro mergem. TRL este o scară de la
        1 la 9 care arată cât de matură e o tehnologie: de la idee până la un
        produs folosit zi de zi.
      </p>
      <RoadmapStory chapters={ROADMAP_CHAPTERS} />
    </section>
  );
}
