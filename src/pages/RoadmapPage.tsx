import RoadmapStory from "../components/RoadmapStory";
import { ROADMAP_CHAPTERS } from "../data/roadmap";

export default function RoadmapPage() {
  return (
    <section className="page">
      <h1>Povestea ColabMe</h1>
      <p>
        De unde am plecat, unde suntem și încotro mergem. TRL este o scară de la
        1 la 9, folosită de{" "}
        <a
          href="https://ec.europa.eu/research/participants/data/ref/h2020/wp/2014_2015/annexes/h2020-wp1415-annex-g-trl_en.pdf"
          target="_blank"
          rel="noopener noreferrer"
        >
          Uniunea Europeană
        </a>
        , care arată cât de matură e o tehnologie: de la idee până la un produs
        folosit zi de zi.
      </p>
      <RoadmapStory chapters={ROADMAP_CHAPTERS} />
    </section>
  );
}
