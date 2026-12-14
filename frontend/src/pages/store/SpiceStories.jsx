import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ChefHat, Sparkles } from 'lucide-react'

const flavours = [
  { slug:'chilli-powder', name:'Chilli Powder', color:'#b63d23', wash:'#f9e8df', note:'A bold touch of warmth.', character:'Warm & vibrant', use:'Curries, chutneys and marinades', tip:'Add a little at a time and adjust the heat to your taste.', detail:'Bring a warming chilli note to everyday dishes, from a simple dal to a richly spiced gravy.' },
  { slug:'turmeric-powder', name:'Turmeric Powder', color:'#a36b08', wash:'#fcf0cc', note:'A golden kitchen essential.', character:'Earthy & golden', use:'Dals, rice and vegetables', tip:'Let a small amount cook into the dish with your other spices.', detail:'A familiar earthy flavour and golden colour for comforting Indian cooking.' },
  { slug:'coriander-powder', name:'Coriander Powder', color:'#4c6e2b', wash:'#eef1dc', note:'Gentle flavour. Plenty of character.', character:'Earthy & citrusy', use:'Vegetable curries, gravies and dals', tip:'Pair with chilli and turmeric to build a rounded curry base.', detail:'A gently fragrant spice that adds depth to everyday gravies and vegetable dishes.' },
  { slug:'garam-masala', name:'Garam Masala', color:'#784522', wash:'#f1e6d9', note:'The aromatic finishing touch.', character:'Warm & aromatic', use:'Chickpeas, rich curries and gravies', tip:'Stir in towards the end of cooking to bring the aroma forward.', detail:'Give your favourite curries a warm, fragrant finish with a traditional masala.' },
  { slug:'chicken-kabab-powder', name:'Chicken Kabab Powder', color:'#ad491e', wash:'#f9e8d7', note:'Made for your next chicken night.', character:'Savoury masala flavour', use:'Chicken kebabs and marinades', tip:'Mix with your marinade, coat evenly and cook the chicken thoroughly.', detail:'Explore a chicken masala for flavourful marinades, kebabs and family meals.' },
  { slug:'fish-fry-masala-powder', name:'Fish Fry Masala Powder', color:'#206c7a', wash:'#e2efec', note:'A coastal favourite, your way.', character:'Fragrant masala flavour', use:'Pan-fried fish and fish marinades', tip:'Coat evenly, rest briefly in the refrigerator, then cook the fish through.', detail:'Bring a fragrant masala coating to fish, ready for the pan and a squeeze of fresh lime.' },
]

export default function SpiceStories({ catalog, renderPack }) {
  const [selected, setSelected] = useState(0)
  const flavour = flavours[selected]
  const product = catalog.find(item => item.slug === flavour.slug) || flavour

  return <section className="store-section spice-stories" aria-labelledby="spice-stories-title">
    <div className="story-heading"><div><p className="home-eyebrow">COLOUR. AROMA. CHARACTER.</p><h2 id="spice-stories-title">Every spice has a story.</h2></div><p>Discover its flavour, find your dish and make it your own.</p></div>
    <div className="story-choices" role="group" aria-label="Explore a spice">
      {flavours.map((item,index) => <button type="button" key={item.slug} onClick={() => setSelected(index)} aria-pressed={selected === index}><span style={{background:item.color}} aria-hidden="true" />{item.name}</button>)}
    </div>
    <div className="spice-story-panel" style={{'--story-color':flavour.color,'--story-wash':flavour.wash}} key={flavour.slug}>
      <div className="spice-story-art">
        <div className="spice-orbit" aria-hidden="true"><span /><span /><span /><span /><span /><span /></div>
        <span className="story-sparkle" aria-hidden="true"><Sparkles size={30} /></span>
        <Link className="story-pack" to={'/shop/' + flavour.slug} aria-label={'View ' + flavour.name}>{renderPack(product)}</Link>
        <div className="story-spice-detail" aria-hidden="true">{renderPack({name:flavour.name,slug:flavour.slug})}</div>
      </div>
      <div className="spice-story-copy">
        <p className="story-note">{flavour.note}</p><h3>{flavour.name}</h3><p>{flavour.detail}</p>
        <dl><div><dt>Flavour notes</dt><dd>{flavour.character}</dd></div><div><dt>Try it in</dt><dd>{flavour.use}</dd></div></dl>
        <div className="story-tip"><ChefHat size={21} aria-hidden="true" /><p>{flavour.tip}</p></div>
        {product.ingredients && <details><summary>Product ingredients</summary><p>{product.ingredients}</p></details>}
        <Link className="store-button" to={'/shop/' + flavour.slug}>Explore {flavour.name} <ArrowRight size={16} /></Link>
      </div>
    </div>
  </section>
}
