import { newsItems } from './data'

export default function News() {
  return (
    <section id="news" className="omorson__section" aria-labelledby="omorson-news-title">
      <div className="omorson__container">
        <p className="omorson__sectionIndex">05 / News</p>
        <h2 id="omorson-news-title">Latest notes</h2>
        <div className="omorson__newsList">
          {newsItems.map((item) => (
            <article key={item.title}>
              <time>{item.date}</time>
              <h3>{item.title}</h3>
              <p>{item.text}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
