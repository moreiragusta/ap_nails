/** Página inicial do mostruário (modelo.nukkitech.com.br): escolha do ramo. */
import { useEffect } from 'react';
import { photosOf, photoUrl } from './photos';
import { ORDER, PROFILES } from './profiles';
import './modelo.css';

export default function Home() {
  useEffect(() => { document.title = 'Modelo · Sistema de agendamento NUKKI'; }, []);
  return (
    <main className="mdl-home">
      <header>
        <p className="mdl-home-brand">NUKKI</p>
        <h1>Sistema de agendamento</h1>
        <p className="mdl-home-lead">
          Site para os clientes marcarem horário sozinhos e painel no celular para cuidar da agenda,
          dos clientes e do financeiro. Escolha um ramo e veja como fica. Pode mexer à vontade: nada é salvo.
        </p>
      </header>
      <ul className="mdl-home-grid">
        {ORDER.map((s) => {
          const p = PROFILES[s];
          return (
            <li key={s}>
              <a href={`/${s}`} className="mdl-home-card">
                <img src={photoUrl(photosOf(s).cover)} alt="" loading="lazy" />
                <span className="mdl-home-info">
                  <small>{p.ramo}</small>
                  <strong>{p.business.name}</strong>
                  <span>{p.pros.length > 1 ? `Equipe de ${p.pros.length} profissionais` : 'Profissional autônomo'}</span>
                </span>
              </a>
            </li>
          );
        })}
      </ul>
      <footer>Todos os nomes, clientes e números são fictícios.</footer>
    </main>
  );
}
