'use strict';
// Round trips through the real completion-plan serializer, collection adapters
// and existing swap readers. No browser, storage writes or network are needed.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '../..');
const src = path.join(root, 'src/js');
const template = JSON.parse(fs.readFileSync(path.join(root, 'app/catalogue-template.json'), 'utf8'));
const clone = (value) => JSON.parse(JSON.stringify(value));
const quote = JSON.stringify;

function fixture(options = {}) {
  const values = new Map();
  if (options.definition) values.set('colecoes-catalogos-v1', JSON.stringify([options.definition]));
  if (options.custom) values.set('colecoes-minhas', JSON.stringify([options.custom]));
  values.set('colecao-aberta', options.definition?.id || options.custom?.id || options.id || 'idolos');
  // Sentinels must never be incorporated into a publicly copied missing list.
  values.set('private-fixture-key', 'PRIVATE_SHARE_KEY_4eab');
  let writes = 0;
  const context = vm.createContext({
    URL, URLSearchParams, TextEncoder, TextDecoder, Uint8Array,
    location: { hash: '', origin: 'https://album.example.test', pathname: '/private-preview/' },
    localStorage: {
      getItem: (key) => values.get(key) ?? null,
      setItem() { writes++; throw new Error('A missing-list round trip must not write storage.'); },
      removeItem() { writes++; throw new Error('A missing-list round trip must not remove storage.'); }
    },
    fetch() { throw new Error('A missing-list round trip must not use the network.'); },
    btoa: (text) => Buffer.from(text, 'binary').toString('base64'),
    atob: (text) => Buffer.from(text, 'base64').toString('binary')
  });
  const run = (code) => vm.runInContext(code, context);
  for (const name of ['00-base.js', '00-config.js', '01-numeros.js', '02-catalogos.js', '02-idolos.js',
    '02-mundial.js', '03-colecoes.js', '04-cartas-ou-cromos.js', '08-ler-listas.js', '25-concluir-modelo.js']) {
    let code = fs.readFileSync(path.join(src, name), 'utf8');
    if (name === '02-idolos.js') code = code.replace('{/*CARTAS*/}', fs.readFileSync(path.join(root, 'src/dados/idolos.json'), 'utf8'));
    run(code);
  }
  run('let state={lang:"pt",para:"PRIVATE_RECIPIENT_71bf",friend:"PRIVATE_FRIEND_TEXT_19dd"}; let PROMISES=[{who:"PRIVATE_RECIPIENT_71bf",code:ALL[0],n:1}]; let fixtureQuantities={}; const held=code=>fixtureQuantities[code]||0; const freeSpares=code=>Math.max(0,held(code)-1);');
  const json = (expression) => JSON.parse(run('JSON.stringify(' + expression + ')'));
  return {
    get writes() { return writes; },
    codes: json('ALL'),
    marker: run('LIST_MARK'),
    share(quantities, language) {
      return run(`fixtureQuantities=${quote(quantities)}; state.lang=${quote(language)}; swapText()`);
    },
    make(missing, language, includeOptional = true, promised = {}) {
      return run(`(() => {
        const missing = new Set(${quote(missing)});
        const quantities = Object.fromEntries(ALL.map(code => [code, missing.has(code) ? 0 : 1]));
        const promised = ${quote(promised)};
        for (const [code, n] of Object.entries(promised)) if (!missing.has(code)) quantities[code] = n + 2;
        const plan = FinishPlanModel.build({sections: SET.sections, quantities, promised}, {includeOptional: ${includeOptional}});
        return FinishPlanModel.missingList(plan, {
          title: COL.title, marker: LIST_MARK, language: ${quote(language)},
          formatCodes: codes => SET.ranges(codes, '-')
        });
      })()`);
    },
    read(text, fallback = 'spares') {
      return json(`(() => {
        const message = ${quote(text)}, wrongCollection = otherCollection(message);
        if (wrongCollection) return {wrongCollection};
        const result = readFriend(message, ${quote(fallback)});
        return {wrongCollection, needs: [...result.needs], spares: [...result.spares], unknown: result.unknown};
      })()`);
    }
  };
}

function assertNeeds(f, text, codes) {
  for (const fallback of ['spares', 'needs']) {
    const result = f.read(text, fallback);
    assert.equal(result.wrongCollection, '');
    assert.deepEqual(result.needs, codes);
    assert.deepEqual(result.spares, []);
    assert.deepEqual(result.unknown, []);
  }
  assert.equal(f.writes, 0);
}

test('Ídolos missing 5 and 9 never turns the count 2 into a requested card, in PT and EN', () => {
  const f = fixture();
  for (const language of ['pt', 'en']) {
    const text = f.make(['5', '9'], language);
    assertNeeds(f, text, ['5', '9']);
    assert.ok(text.endsWith('IDOLOS-LISTA'));
  }
});

test('Ídolos special printed codes survive the existing swap reader exactly', () => {
  const f = fixture(), wanted = ['F1', 'S3', '211P', 'AU-2'];
  for (const language of ['pt', 'en']) assertNeeds(f, f.make(wanted, language), wanted);
});

test('Mundial keeps 00, introductory and team codes without interpreting totals as stickers', () => {
  const f = fixture({ id: 'mundial26' }), wanted = ['00', 'FWC 1', 'BRA 3', 'POR 15', 'ENG 20'];
  for (const language of ['pt', 'en']) assertNeeds(f, f.make(wanted, language), wanted);
});

test('Imported-template missing codes remain needs under the default spares input mode', () => {
  const f = fixture({ definition: clone(template) });
  for (const language of ['pt', 'en']) assertNeeds(f, f.make(f.codes, language), f.codes);
});

test('Quoted imported codes that resemble list headers or markers remain exact codes', () => {
  const definition = clone(template);
  for (const code of ['Missing: 5', 'A;B', 'IDOLOS-LISTA', 'A "quote" 2']) {
    definition.cards.push({ code, section: 'base', name: '', club: '', image: { status: 'none', url: null } });
  }
  const f = fixture({ definition });
  for (const language of ['pt', 'en']) assertNeeds(f, f.make(f.codes, language), f.codes);
});

test('The list identifies its imported catalogue revision and rejects a different revision or collection', () => {
  const first = clone(template), next = clone(template); next.revision++;
  const a = fixture({ definition: first }), b = fixture({ definition: next }), idolos = fixture();
  const text = a.make(['00', 'POR 15'], 'en');
  assertNeeds(a, text, ['00', 'POR 15']);
  assert.match(b.read(text).wrongCollection, /outra coleção ou revisão/);
  assert.match(idolos.read(text).wrongCollection, /outra coleção ou revisão/);
  assert.equal(b.writes + idolos.writes, 0);
});

test('A base-only goal copies only missing base codes and retains catalogue identity', () => {
  const f = fixture({ definition: clone(template) });
  for (const language of ['pt', 'en']) {
    const text = f.make(['00', 'AU-1', '1P'], language, false);
    assertNeeds(f, text, ['00']);
    assert.match(text, /\((?:só base|base only), 1 (?:de|of) 4\)/);
  }
});

test('Completed albums export an empty needs list, not a numeric zero code or a spare', () => {
  for (const options of [{}, { id: 'mundial26' }, { definition: clone(template) }]) {
    const f = fixture(options);
    for (const language of ['pt', 'en']) assertNeeds(f, f.make([], language), []);
  }
});

test('Marked custom lists do not turn title numbers or list-like title words into cards', () => {
  for (const title of ['Test album 7', 'Missing spares album 7', '7']) {
    const f = fixture({ custom: { id: 'ctestfixture', title, total: 10, word: 'carta' } });
    for (const language of ['pt', 'en']) {
      assertNeeds(f, f.make(['5', '9'], language), ['5', '9']);
      assertNeeds(f, f.make([], language), []);
    }
  }
});

test('Normal custom swap text marks its identity and does not create a spare from Euro 24', () => {
  for (const title of ['Euro 24', '7', 'Missing spares album 24']) {
    const f = fixture({ custom: { id: 'ctestfixture', title, total: 30, word: 'carta' } });
    const quantities = Object.fromEntries(f.codes.map(code => [code, code === '7' ? 2 : 1]));
    for (const language of ['pt', 'en']) {
      const text = f.share(quantities, language);
      assert.ok(text.endsWith('\n' + f.marker), 'custom text includes its canonical list marker');
      for (const greeting of ['', 'Olá!\n', 'Hello!\n\n']) {
        assert.deepEqual(f.read(greeting + text), { wrongCollection: '', needs: [], spares: ['7'], unknown: [] });
      }
    }
    assert.equal(f.writes, 0);
  }
});

test('A greeting before a marked PT/EN completion plan does not turn the custom title into a card', () => {
  for (const title of ['Euro 24', '7', 'Missing spares album 24']) {
    const f = fixture({ custom: { id: 'ctestfixture', title, total: 30, word: 'carta' } });
    for (const language of ['pt', 'en']) {
      const text = f.make(['5', '9'], language);
      for (const greeting of ['Olá!\n', 'Hello!\n\n']) assertNeeds(f, greeting + text, ['5', '9']);
    }
  }
});

test('Only a title before the first list header is removed; a matching code inside the list remains', () => {
  const f = fixture({ custom: { id: 'ctestfixture', title: '7', total: 30, word: 'carta' } });
  for (const header of ['Faltam:', 'Missing:']) {
    // The second 7 is an item, even though it is also the collection title.
    assertNeeds(f, 'Olá!\n7\n' + header + '\n7\n5\n' + f.marker, ['7', '5']);
    // There is no title before this header: the first matching 7 is an item.
    assertNeeds(f, 'Olá!\n' + header + '\n7\n5\n' + f.marker, ['7', '5']);
  }
  // A marker without a header is insufficient evidence to remove a number.
  assert.deepEqual(f.read('7\n' + f.marker), { wrongCollection: '', needs: [], spares: ['7'], unknown: [] });
});

test('A custom numeric title does not suppress an ordinary unmarked standalone card input', () => {
  const f = fixture({ custom: { id: 'ctestfixture', title: '7', total: 10, word: 'carta' } });
  assert.deepEqual(f.read('7'), { wrongCollection: '', needs: [], spares: ['7'], unknown: [] });
  assert.deepEqual(f.read('7', 'needs'), { wrongCollection: '', needs: ['7'], spares: [], unknown: [] });
  assert.equal(f.writes, 0);
});

test('Copied missing lists do not expose promise names, private text, keys or preview URLs', () => {
  const f = fixture({ definition: clone(template) });
  const text = f.make(['POR 15'], 'en', true, { '00': 2 });
  assertNeeds(f, text, ['POR 15']);
  for (const secret of ['PRIVATE_RECIPIENT_71bf', 'PRIVATE_FRIEND_TEXT_19dd', 'PRIVATE_SHARE_KEY_4eab',
    'album.example.test', '/private-preview/']) assert.ok(!text.includes(secret), secret);
});
