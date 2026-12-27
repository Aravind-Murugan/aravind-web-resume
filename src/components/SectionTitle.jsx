export default function SectionTitle({ title, intro }) {
  return (
    <div className="container section-title" data-aos="fade-up">
      <h2>{title}</h2>
      {intro ? <p>{intro}</p> : null}
    </div>
  );
}
