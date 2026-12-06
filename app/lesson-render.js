/* Rendu des données de leçon FRENCHOIS — à charger après moteur.js. */
(function (window, document) {
  'use strict';

  if (!window || !document) return;

  function asText(value) {
    return value == null ? '' : String(value);
  }

  /* Les helpers historiques QCM/fill construisent du HTML par interpolation.
     On leur transmet donc des chaînes échappées pour éviter toute injection. */
  function escapeHTML(value) {
    return asText(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function addNotice(section, message) {
    var notice = el('p', 'lesson-render-notice', message);
    notice.setAttribute('role', 'status');
    notice.style.color = 'var(--muted)';
    section.appendChild(notice);
  }

  function makeSection(parent, title, containerId) {
    var section = el('section', 'ex-card');
    section.appendChild(el('h2', '', title));
    var container = el('div');
    container.id = containerId;
    section.appendChild(container);
    parent.appendChild(section);
    return { section: section, container: container };
  }

  function renderLessonData(data, opts) {
    var zone = document.getElementById('exercise-zone');
    if (!zone) {
      if (window.console && typeof window.console.warn === 'function') {
        window.console.warn('[FRENCHOIS] Conteneur #exercise-zone introuvable.');
      }
      return false;
    }
    if (!data || typeof data !== 'object') {
      zone.textContent = 'Le contenu de cette étape est indisponible.';
      return false;
    }

    opts = opts && typeof opts === 'object' ? opts : {};
    var niveau = asText(opts.niveau || 'a1').toUpperCase();
    var etape = asText(opts.etape || '1');
    var qcm = Array.isArray(data.qcm) ? data.qcm : [];
    var fill = Array.isArray(data.fill) ? data.fill : [];
    var match = Array.isArray(data.match) ? data.match : [];

    while (zone.firstChild) zone.removeChild(zone.firstChild);

    var header = el('header', 'lesson-header');
    var meta = el('div', 'lesson-meta');
    meta.appendChild(el('div', 'lesson-tag', niveau + ' · ÉTAPE ' + etape));
    meta.appendChild(el('h1', 'lesson-title', data.title == null ? 'Étape ' + etape : asText(data.title)));
    meta.appendChild(el('p', 'lesson-subtitle', asText(data.intro || '')));
    header.appendChild(meta);
    zone.appendChild(header);

    if (qcm.length) {
      var qcmBlock = makeSection(zone, 'Choisis la bonne réponse', 'qcm-zone');
      var qcmScore = el('div', 'score-box');
      qcmScore.id = 'qcm-score';
      qcmScore.appendChild(el('div', 'score-emoji')).id = 'qcm-score-em';
      qcmScore.appendChild(el('div', 'score-num')).id = 'qcm-score-n';
      qcmScore.appendChild(el('div', 'score-msg')).id = 'qcm-score-m';
      qcmBlock.section.appendChild(qcmScore);

      if (typeof window.buildQCM === 'function') {
        var safeQuestions = qcm.map(function (item) {
          item = item && typeof item === 'object' ? item : {};
          var options = Array.isArray(item.opts) ? item.opts : [];
          var answer = Number(item.ans);
          return {
            q: escapeHTML(item.q),
            opts: options.map(escapeHTML),
            ans: Number.isInteger(answer) && answer >= 0 && answer < options.length ? answer : -1
          };
        });
        try {
          window.buildQCM('qcm-zone', safeQuestions, 'qcm-score', 'var(--a1)');
        } catch (error) {
          addNotice(qcmBlock.section, 'Le questionnaire n’a pas pu être affiché.');
          if (window.console && typeof window.console.error === 'function') window.console.error('[FRENCHOIS] buildQCM a échoué :', error);
        }
      } else {
        addNotice(qcmBlock.section, 'Le questionnaire est indisponible : le moteur QCM n’est pas chargé.');
      }
    }

    if (fill.length) {
      var fillBlock = makeSection(zone, 'Complète les phrases', 'fill-zone');
      var actions = el('div', 'exercise-actions');
      var checkButton = el('button', 'primary-btn', 'Vérifier');
      checkButton.type = 'button';
      checkButton.id = 'fill-check';
      var fillScore = el('strong', 'score-pill');
      fillScore.id = 'fill-score';
      actions.appendChild(checkButton);
      actions.appendChild(fillScore);
      fillBlock.section.appendChild(actions);

      if (typeof window.buildFill === 'function') {
        var safeFill = fill.map(function (item) {
          item = item && typeof item === 'object' ? item : {};
          return { sentence: escapeHTML(item.sentence), answer: escapeHTML(item.answer) };
        });
        try {
          window.buildFill('fill-zone', safeFill);
          if (typeof window.checkFill === 'function') {
            checkButton.addEventListener('click', function () {
              try {
                var result = window.checkFill('fill-zone', 'fill-score');
                if (result && typeof window.saveLessonProgress === 'function') {
                  try { window.saveLessonProgress(asText(opts.niveau || 'a1') + '-' + etape, result.correct, result.total); } catch (_) {}
                }
              } catch (error) {
                addNotice(fillBlock.section, 'La vérification des réponses a échoué.');
                if (window.console && typeof window.console.error === 'function') window.console.error('[FRENCHOIS] checkFill a échoué :', error);
              }
            });
          } else {
            checkButton.disabled = true;
            addNotice(fillBlock.section, 'La vérification est indisponible : le moteur de correction est absent.');
          }
        } catch (error) {
          addNotice(fillBlock.section, 'Les phrases à compléter n’ont pas pu être affichées.');
          if (window.console && typeof window.console.error === 'function') window.console.error('[FRENCHOIS] buildFill a échoué :', error);
        }
      } else {
        checkButton.disabled = true;
        addNotice(fillBlock.section, 'Les phrases à compléter sont indisponibles : le moteur fill n’est pas chargé.');
      }
    }

    if (match.length) {
      var matchBlock = makeSection(zone, 'Associe les mots', 'match-zone');
      if (typeof window.buildMatch === 'function') {
        /* buildMatch utilise textContent pour les libellés : pas d’échappement HTML ici. */
        var safePairs = match.map(function (pair) {
          if (Array.isArray(pair)) return [asText(pair[0]), asText(pair[1])];
          if (pair && typeof pair === 'object') return { left: asText(pair.left), right: asText(pair.right) };
          return ['', ''];
        });
        try {
          window.buildMatch('match-zone', safePairs);
        } catch (error) {
          addNotice(matchBlock.section, 'L’exercice d’association n’a pas pu être affiché.');
          if (window.console && typeof window.console.error === 'function') window.console.error('[FRENCHOIS] buildMatch a échoué :', error);
        }
      } else {
        addNotice(matchBlock.section, 'L’exercice d’association est indisponible : le moteur match n’est pas chargé.');
      }
    }
    return true;
  }

  window.renderLessonData = renderLessonData;
})(window, document);
