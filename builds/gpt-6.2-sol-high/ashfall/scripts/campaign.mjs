import assert from 'node:assert/strict'

export async function playCampaign(page) {
  const picture = async (name) => page.screenshot({ path: 'oneshot/' + name + '.png' })
  const inspect = (points) => page.evaluate(points => {
    let state
    window.dispatchEvent(new CustomEvent('ashfall:inspect', { detail: { points, reply: value => { state = value } } }))
    return state
  }, points)
  const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
  const usable = (p) => p?.visible && p.x > 38 && p.x < 1045 && p.y > 110 && p.y < 590
  const press = (key) => page.keyboard.press(key)
  const sleep = (ms) => new Promise(r => setTimeout(r, ms))
  const button = (name) => page.getByRole('button', {name, exact:true})
  const inside = (s, p) => {
    const x = p.x - s.origin.x, z = p.z - s.origin.z
    const d = Math.hypot(x, z), dot = x * s.aim.x + z * s.aim.z
    if (s.kind === 'lane') return dot >= 0 && dot <= s.range && Math.abs(x * s.aim.z - z * s.aim.x) <= s.width
    return d <= s.range && (s.kind === 'circle' || dot >= d * s.width)
  }
  let frames = []
  let captured = false
  let bossPhase = 0
  let goes = 0
  const click = async (x, y, button = 'left') => page.mouse.click(x, y, {button})
  async function toward(s, destination, skip = 0) {
    const d = dist(s.at, destination)
    const samples = [Math.min(d, 7.8), Math.min(d, 5.2), Math.min(d, 3.4), Math.min(d, 2.3)]
      .filter(r => r > .6).map(r => ({x: s.at.x + (destination.x - s.at.x) * r / d, z: s.at.z + (destination.z - s.at.z) * r / d}))
    const projected = (await inspect(samples)).projected
    const best = projected.filter(usable)[skip] ?? projected.find(usable)
    if (best) { await click(best.x, best.y); return true }
    return false
  }
  async function dodge(s, threat, goal) {
    const samples = Array.from({length: 12}, (_, i) => {
      const a = i * Math.PI / 6
      return {x: s.at.x + 4.15 * Math.sin(a), z: s.at.z + 4.15 * Math.cos(a)}
    }).filter(p => Math.abs(p.x) < 15.8 && p.z > 1 && !inside(threat, p)).sort((a,b) => dist(a, goal) - dist(b, goal))
    const { projected } = await inspect(samples)
    const safe = projected.find(usable)
    if (!safe) return false
    await page.mouse.move(safe.x, safe.y)
    if (s.evade > 0) await press('Space')
    else await click(safe.x, safe.y)
    await sleep(190)
    return true
  }
  async function act(s, foe, mark) {
    const goal = foe ?? mark
    if (!goal) return
    if (s.hp < s.max * .46 && s.belt[0]) await press('1')
    if (s.focus < 20 && s.belt[1]) await press('2')
    if (s.evade < 1 && s.belt[2]) await press('3')
    if (s.hp < s.max * .37 && s.belt[3]) await press('4')
    const shape = s.shapes.find(a => a.owner !== 'hero' && a.time > a.duration * .20 && inside(a, s.at))
    if (shape && await dodge(s, shape, goal)) return
    if (foe && usable(foe.screen) && dist(s.at, goal) < 14.8) {
      await page.mouse.move(foe.screen.x, foe.screen.y)
      if (s.target !== foe.id || !s.moving) await click(foe.screen.x, foe.screen.y)
      if (dist(s.at, goal) < 9 && !s.cooldowns.volley && s.focus >= 21) await click(foe.screen.x, foe.screen.y, 'right')
      else if (!s.cooldowns.ghost && dist(s.at, goal) < 14 && s.focus >= 13) await press('KeyQ')
      else if (!s.cooldowns.snare && s.focus >= 17 && dist(s.at, goal) < 12 && foe.kind !== 'conduit') await press('KeyW')
      return
    }
    if (mark && dist(s.at, goal) < 3.05) {
      const label = page.locator('[data-world-id="' + mark.id + '"]')
      if (await label.isVisible()) {
        await label.click({force:true, timeout:1500}).catch(() => {})
      } else await press('KeyF')
      return
    }
    if (mark) {
      const label = page.locator('[data-world-id="' + mark.id + '"]')
      const rc = await label.boundingBox({timeout: 450}).catch(() => null)
      if (rc && usable({x:rc.x + rc.width/2,y:rc.y + rc.height/2,visible:true})) {
        await click(rc.x + rc.width/2, rc.y + rc.height/2)
        return
      }
    }
    await toward(s, goal)
  }
  async function until(label, done, choose, limitMs = 90000) {
    const finish = Date.now() + limitMs
    let s
    let last = Date.now()
    while (Date.now() < finish) {
      s = await inspect()
      if (done(s)) { console.log('Campaign · ' + label + ' (level ' + s.level + ')'); return s }
      if (s.death) throw Error('Campaign died to ' + s.death + ', ' + label)
      if (s.zone === 'sanctum') {
        const engine = s.foes.find(a => a.kind === 'engine')
        if (engine?.phase > bossPhase) {
          bossPhase = engine.phase
          if (bossPhase === 2 && !captured) {
            captured = true
            await picture('starlock')
          }
          if (bossPhase === 1) await picture('engine')
          if (bossPhase === 3) await picture('fracture')
        }
      }
      if (Date.now() - last > 1700) {
        frames.push(s.framesPerSecond)
        last = Date.now()
      }
      goes++
      const [foe, mark] = choose(s)
      await act(s, foe, mark)
      await sleep(135)
    }
    console.log(JSON.stringify(s))
    throw Error('Campaign timed out: ' + label)
  }
  const mark = (s,id) => s.marks.find(m => m.id === id)
  const best = (s, list = s.foes) => [...list].sort((a,b) => dist(s.at,a) - dist(s.at,b))[0]
  const normal = (s, max) => best(s, s.foes.filter(a => a.z < max))
  await until('first pack', s => s.cleared.filter(id => id.startsWith('march:')).length >= 3, s => [normal(s,19)])
  await picture('march-cleared')
  await until('Ashway attuned', s => s.waypoint, s => {
    const enemy = normal(s,38)
    return enemy ? [enemy] : [null, mark(s,'ashway')]
  })
  await picture('ashway')
  await until('Toll-Keeper defeated', s => s.cleared.includes('march:13'), s => [best(s)])
  await until('entered archive', s => s.zone === 'archive', s => [null,mark(s,'archive')])
  await until('Archive Lantern', s => dist(s.at,mark(s,'archiveLight')) < 2.9, s => [null, mark(s,'archiveLight')])
  await press('KeyF')
  await until('Artificer freed', s => s.rescue, s => {
    const enemy = normal(s,35)
    return enemy ? [enemy] : [null,mark(s,'rescue')]
  })
  await picture('archive')
  await until('counterweight raised', s => s.shortcut, s => {
    const enemy = normal(s,45)
    return enemy ? [enemy] : [null,mark(s,'shortcut')]
  })
  await until('entered sanctum', s => s.zone === 'sanctum', s => {
    const enemy = best(s)
    return enemy ? [enemy] : [null,mark(s,'sanctum')]
  })
  await until('Engine defeated', s => s.complete, s => {
    const engine = s.foes.find(a => a.kind === 'engine')
    const conduits = s.foes.filter(a => a.kind === 'conduit')
    const adds = s.foes.filter(a => a.kind === 'scribe' && a.active && dist(s.at,a) < 12)
    return [best(s, conduits) ?? best(s, adds) ?? engine]
  }, 130000)
  await until('Relic collected', s => !s.loot.some(l => l.rarity === 'Relic'), s => [null,s.loot.find(l => l.rarity === 'Relic')])
  await until('returned with the star-heart', s => s.dialog === 'victory', s => [null, mark(s,'return')])
  await picture('victory')
  await button('Return to the hearth').click()
  await press('Escape')
  await button('Begin Veteran expedition').click()
  await button('Begin expedition').click()
  let state = await inspect()
  assert.equal(state.difficulty, 'Veteran')
  await until('Veteran March replay', s => s.zone === 'march' && s.cleared.some(id => id.startsWith('march:')), s => s.zone === 'refuge' ? [null,mark(s,'march')] : [best(s)])
  await picture('veteran')
  state = await inspect()
  assert.equal(state.complete, true)
  assert.equal(state.difficulty, 'Veteran')
  console.log('Campaign finished. ' + goes + ' control cycles; SwiftShader frame samples collected: ' + frames.length + '.')
  return captured
}

