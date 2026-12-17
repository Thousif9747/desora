import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, Leaf, MapPin, Store, Utensils } from 'lucide-react'
import './our-story.css'

const chapters = [
  { label:'01 · The beginning', title:'Kolar. 2026. A new beginning.', text:'Syed Muheeb started Desora Spices in Kolar in 2026. A local beginning, with an idea that feels familiar in every Indian home: everyday cooking deserves flavour worth coming back to.', icon:MapPin },
  { label:'02 · The idea', title:'A place in the everyday kitchen.', text:'Desora’s story centres on the meals we make again and again. A comforting dal. A lively fish fry. Chicken prepared for a gathering. The ambition is simple: make Desora a welcome part of those everyday moments.', icon:Utensils },
  { label:'03 · The next chapter', title:'Grow with the people who cook.', text:'The next chapter is about building relationships—with home cooks, neighbourhood retailers and busy kitchens. Desora’s ambition is to grow from its Kolar beginnings, one conversation and one spice cupboard at a time.', icon:Store },
]

export default function OurStory() {
  const [chapter, setChapter] = useState(0)
  const reduced = useReducedMotion()
  const current = chapters[chapter]
  const Icon = current.icon
  return <div className="origin-page">
    <section className="store-section origin-intro" aria-labelledby="origin-title">
      <div className="origin-copy"><p className="home-eyebrow">OUR STORY · KOLAR, KARNATAKA</p><h1 id="origin-title">Every big dream<br />starts <em>somewhere.</em></h1><p className="origin-lead">Ours began in Kolar, with Syed Muheeb and a new spice story in 2026.</p><Link className="store-button" to="/shop">Meet the spices <ArrowRight size={17} /></Link></div>
      <div className="origin-keepsake" aria-label="Desora Spices, founded by Syed Muheeb in Kolar, 2026"><span className="origin-stamp"><MapPin size={18} /> KOLAR · KARNATAKA</span><div className="origin-year">20<span>26</span></div><div className="origin-keepsake-bottom"><Leaf size={28} strokeWidth={1} /><span>A local beginning.<br /><strong>A flavourful future.</strong></span></div></div>
    </section>
    <section className="origin-founder"><div className="store-section origin-founder-inner"><div className="origin-monogram" aria-hidden="true">SM<span>FOUNDER</span></div><div><p className="home-eyebrow">THE PERSON BEHIND DESORA</p><h2>Meet Syed Muheeb.</h2><p>An entrepreneur starting a new chapter in Kolar. In 2026, Syed Muheeb founded Desora Spices—a brand with its name on the pack and its story still being written.</p><p>For Desora, the opportunity is in the everyday: the meals that bring people together, the shops that serve their neighbourhoods and the kitchens that give familiar ingredients their own character.</p></div></div></section>
    <section className="store-section origin-chapters" aria-labelledby="chapters-title"><div className="store-row"><div><p className="home-eyebrow">SMALL BEGINNINGS. OPEN POSSIBILITIES.</p><h2 id="chapters-title">Turn the page.</h2></div><span className="origin-chapter-count" aria-hidden="true">0{chapter + 1} / 03</span></div><div className="origin-tabs" role="group" aria-label="Explore the Desora story">{chapters.map((item,index) => <button key={item.label} type="button" aria-pressed={index === chapter} onClick={() => setChapter(index)}>{item.label}<ArrowRight size={16} /></button>)}</div><AnimatePresence mode="wait" initial={false}><motion.article key={chapter} className="origin-chapter" initial={reduced ? false : {opacity:0,y:12}} animate={{opacity:1,y:0}} exit={{opacity:0}} transition={{duration:.2}} aria-live="polite"><Icon size={42} strokeWidth={1.2} aria-hidden="true" /><div><h3>{current.title}</h3><p>{current.text}</p></div></motion.article></AnimatePresence></section>
    <section className="store-section origin-values" aria-label="The direction we are building towards">{[{icon:Utensils,title:'For the home cook',text:'Spices for comforting routines and new things to try.'},{icon:MapPin,title:'Rooted in Kolar',text:'A local beginning that stays part of our identity.'},{icon:Store,title:'Room to grow together',text:'Conversations with retailers, food businesses and everyday cooks.'}].map(({icon:ValueIcon,title,text}) => <article key={title}><ValueIcon size={25} strokeWidth={1.4} /><h3>{title}</h3><p>{text}</p></article>)}</section>
    <section className="origin-invitation"><div className="store-section"><p className="home-eyebrow">THE STORY IS JUST BEGINNING</p><h2>Make room for Desora<br />in <em>your story.</em></h2><p>Find a spice for your next meal, or talk to us about bringing Desora to your business.</p><div><Link className="store-button" to="/shop">Explore the collection <ArrowRight size={17} /></Link><Link className="store-button outline" to="/wholesale">Grow with Desora <ArrowRight size={17} /></Link></div></div></section>
  </div>
}
