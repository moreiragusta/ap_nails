/**
 * Palavras do painel conforme o ramo. O sistema foi escrito para uma profissional e clientes
 * mulheres; na barbearia o público é masculino e em outros ramos o "ateliê" tem outro nome.
 * No mostruário, troca os textos na tela. TODO(sistema real): levar isso para o próprio código.
 */
import type { Profile } from './types';

type Rule = [RegExp, string];

const MASC: Rule[] = [
  [/\bSumidas\b/g, 'Sumidos'], [/\bsumidas\b/g, 'sumidos'], [/\bsumida\b/g, 'sumido'], [/“sumida”/g, '“sumido”'],
  [/Cliente excluída/g, 'Cliente excluído'], [/Cliente não encontrada/g, 'Cliente não encontrado'],
  [/\bNenhuma cliente\b/g, 'Nenhum cliente'], [/\buma cliente\b/g, 'um cliente'], [/\boutra cliente\b/g, 'outro cliente'],
  [/\bda cliente\b/g, 'do cliente'], [/à cliente\b/g, 'ao cliente'], [/\ba cliente\b/g, 'o cliente'], [/\bA cliente\b/g, 'O cliente'],
  [/\bNova cliente\b/g, 'Novo cliente'], [/\bcliente nova\b/g, 'cliente novo'],
  [/\bClientes confirmadas\b/g, 'Clientes confirmados'], [/ confirmada ✓/g, ' confirmado ✓'],
  [/\bEla tem\b/g, 'Ele tem'], [/\bavisada\b/g, 'avisado'], [/\bas clientes\b/g, 'os clientes'], [/\bAs clientes\b/g, 'Os clientes'],
  [/\bdas clientes\b/g, 'dos clientes'], [/\bnas clientes\b/g, 'nos clientes'],
];

function rulesFor(p: Profile): Rule[] {
  const team = p.pros.length > 1;
  const place = { unhas: 'Seu ateliê', barbearia: 'Sua barbearia', cilios: 'Seu estúdio', salao: 'Seu salão', maquiagem: 'Seu estúdio' }[p.slug];
  const rules: Rule[] = [[/Seu ateliê/g, place]];
  if (team) {
    rules.push(
      [/^Sobre mim$/g, p.content.aboutTitle], [/Sua foto e seu texto na página/g, 'Foto e texto da página'],
      [/Recebi seu pedido!/g, 'Recebemos seu pedido!'], [/Vou confirmar/g, 'Vamos confirmar'],
    );
  }
  if (p.masculine) rules.push(...MASC);
  return rules;
}

const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'OPTION']);

export function startVocab(p: Profile) {
  const rules = rulesFor(p);
  const fix = (node: Text) => {
    const parent = node.parentElement;
    if (!parent || SKIP.has(parent.tagName) || parent.isContentEditable) return;
    const before = node.data;
    let after = before;
    for (const [re, to] of rules) after = after.replace(re, to);
    if (after !== before) node.data = after;
  };
  const walk = (root: Node) => {
    if (root.nodeType === Node.TEXT_NODE) return fix(root as Text);
    const it = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = it.nextNode(); n; n = it.nextNode()) fix(n as Text);
  };
  walk(document.body);
  new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'characterData') fix(m.target as Text);
      else m.addedNodes.forEach(walk);
    }
  }).observe(document.body, { subtree: true, childList: true, characterData: true });
}
