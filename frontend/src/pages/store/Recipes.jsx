import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, ChefHat, CookingPot, Flame, Leaf, Utensils } from 'lucide-react'

const pairings = {
  'Turmeric Rice': { spice:'Turmeric Powder', slug:'turmeric-powder', color:'#ae7b13', wash:'#f8edc9', position:'50% 0%', note:'Golden comfort for your table', icon:Leaf },
  'Garam Masala Chickpeas': { spice:'Garam Masala', slug:'garam-masala', color:'#8b4d28', wash:'#f1e3d2', position:'8.06% 100%', note:'Warm spices, familiar favourites', icon:CookingPot },
  'Pan-Fried Masala Fish': { spice:'Fish Fry Masala Powder', slug:'fish-fry-masala-powder', color:'#2a7780', wash:'#e4eeea', position:'91.94% 100%', note:'A little coastal inspiration', icon:Flame },
}

export default function Recipes({ recipes }) {
  const [selectedKey, setSelectedKey] = useState(null)
  const reduced = useReducedMotion()
  const recipe = recipes.find(item => String(item.id || item.title) === selectedKey) || recipes[0]
  const pairing = pairings[recipe?.title]
  const slug = recipe?.spice_slug || pairing?.slug
  const Icon = pairing?.icon || CookingPot
  const key = recipe ? String(recipe.id || recipe.title) : ''
  return <section className="store-section recipe-experience" aria-labelledby="recipes-heading">
    <header className="recipe-heading"><div><p className="home-eyebrow">FROM SPICE TO SOMETHING SPECIAL</p><h1 id="recipes-heading">A little inspiration.<br /><em>A lot of flavour.</em></h1><p>Pick a dish, explore the recipe and bring your favourite spices into the kitchen.</p></div><ChefHat size={64} strokeWidth={1} aria-hidden="true" /></header>
    <div className="recipe-workspace">
      <nav className="recipe-menu" aria-label="Choose a recipe">
        <h2>On the menu</h2>
        {recipes.map(item => {
          const itemKey = String(item.id || item.title)
          const ItemIcon = pairings[item.title]?.icon || Utensils
          return <button key={itemKey} type="button" aria-pressed={key === itemKey} onClick={() => setSelectedKey(itemKey)}>
            <span className="recipe-menu-icon"><ItemIcon size={22} /></span><strong>{item.title}</strong><ArrowRight size={17} />
          </button>
        })}
        <Link to="/shop" className="recipe-menu-shop">Explore the spice cupboard <ArrowRight size={16} /></Link>
      </nav>
      {recipe && <AnimatePresence mode="wait" initial={false}>
        <motion.article key={key} className="recipe-feature" style={{'--recipe-color':pairing?.color || '#174510','--recipe-wash':pairing?.wash || '#edf0df'}}
          initial={reduced ? false : {opacity:0,y:14}} animate={{opacity:1,y:0}} exit={{opacity:0,y:reduced ? 0:-8}} transition={{duration:.28}}>
          <div className="recipe-art" aria-hidden="true">
            <div className="recipe-steam"><span /><span /><span /></div>
            {pairing ? <div className="recipe-pack" style={{backgroundPosition:pairing.position}} /> : <Icon className="recipe-pot" size={130} strokeWidth={1} />}
            <span className="recipe-floating-icon"><Icon size={27} strokeWidth={1.5} /></span>
            <p>{pairing?.note || 'Make it your own'}</p>
          </div>
          <div className="recipe-method"><p className="home-eyebrow">LET’S GET COOKING</p><h2>{recipe.title}</h2><h3>The method</h3><p className="recipe-instructions">{recipe.instructions}</p>
            {slug && <Link className="store-button" to={'/shop/' + slug}>Shop {pairing?.slug === slug ? pairing.spice : 'the spice'} <ArrowRight size={16} /></Link>}
          </div>
        </motion.article>
      </AnimatePresence>}
    </div>
    <div className="recipe-bottom-note"><ChefHat size={23} /><p>Found your next meal? Choose your spices and pack sizes, then order online or through WhatsApp.</p><Link to="/shop">Find your flavour <ArrowRight size={16} /></Link></div>
  </section>
}
