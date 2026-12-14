import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, ArrowRight, BookOpen, Users, CalendarDays, MessageSquare } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../lib/api.js';
import { LessonCard } from '../components/cards.jsx';
import { LoadingRow } from '../components/ui.jsx';

export default function Start() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [lessons, setLessons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const panel = user.role === 'admin' ? '/admin' : user.role === 'teacher' ? '/professor' : '/painel';
  useEffect(() => {
    let active = true;
    setLoading(true); setError(false);
    api('/lessons').then(d => { if (active) setLessons(d.lessons || []); })
      .catch(() => { if (active) setError(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [attempt]);
  return <div className="start-page container">
    <section className="start-welcome">
      <span className="eyebrow">O teu espaço de aprendizagem</span>
      <h1>Olá, {user.name.split(' ')[0]} <span aria-hidden="true">👋</span></h1>
      <p>O que vamos aprender hoje?</p>
    </section>
    <form className="start-search" onSubmit={e => { e.preventDefault(); navigate(`/aulas${query.trim() ? `?q=${encodeURIComponent(query.trim())}` : ''}`); }}>
      <Search size={20} aria-hidden="true" />
      <input aria-label="Pesquisar aulas" placeholder="Pesquisar disciplina ou aula" value={query} onChange={e => setQuery(e.target.value)} />
      <button type="submit" className="btn btn-primary">Pesquisar</button>
    </form>
    <nav className="start-shortcuts" aria-label="Acessos rápidos">
      {[{ to: panel, icon: CalendarDays, title: 'O meu painel', text: 'Reservas e atividade' }, { to: '/aulas', icon: BookOpen, title: 'Explorar aulas', text: 'Encontra a próxima aula' }, { to: '/professores', icon: Users, title: 'Professores', text: 'Conhece quem ensina' }, { to: '/mensagens', icon: MessageSquare, title: 'Mensagens', text: 'Continua a conversa' }].map(item => <Link className="start-shortcut" to={item.to} key={item.to}><item.icon size={22} /><strong>{item.title}</strong><span>{item.text}</span></Link>)}
    </nav>
    <section className="start-lessons">
      <div className="start-section-head"><h2>Descobre a tua próxima aula</h2><Link to="/aulas" className="link-arrow">Ver todas <ArrowRight size={16} /></Link></div>
      {loading ? <LoadingRow /> : error ? <div className="start-empty"><h3>Não foi possível carregar as aulas</h3><p>Tenta novamente dentro de instantes.</p><button className="btn btn-primary" onClick={() => setAttempt(n => n + 1)}>Tentar novamente</button></div> : lessons.length ? <div className="grid grid-3">{lessons.slice(0, 6).map(lesson => <LessonCard key={lesson.id} lesson={lesson} />)}</div> : <div className="start-empty"><BookOpen size={28} /><h3>Novas aulas a caminho</h3><p>Quando forem publicadas, encontras as aulas disponíveis aqui.</p><Link className="btn btn-primary" to="/professores">Explorar professores</Link></div>}
    </section>
    <Link className="start-about" to="/apresentacao">Conhecer a plataforma EDUCA <ArrowRight size={16} /></Link>
  </div>;
}
