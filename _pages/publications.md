---
layout: default
permalink: /publications/
title: Publications
description: Research papers and academic work by Ignacio M. De la Jara.
body_class: publications-page

# Backdrop for this page; keys are files in _data/ascii/.
ascii_field: eden_field
nav: true
nav_order: 2
---

<header class="post-header">
  <h1 class="post-title" data-scramble>{{ page.title }}</h1>
  {% include atelier/book.liquid %}
</header>

<div class="paper-archive">
  <div class="paper-tools">
    <div class="paper-filter" role="group" aria-label="Filter publications" hidden>
      <button type="button" data-kind="all" aria-pressed="true">All<span></span></button>
      <button type="button" data-kind="conference" aria-pressed="false">Conferences<span></span></button>
      <button type="button" data-kind="preprint" aria-pressed="false">Preprints<span></span></button>
    </div>
    {% if site.scholar_userid %}
      <a class="paper-scholar" href="https://scholar.google.com/citations?user={{ site.scholar_userid }}">Google Scholar {% include atelier/paper-icon.liquid icon="external" %}</a>
    {% endif %}
  </div>
  <div class="paper-index">
    {% bibliography --template paper %}
  </div>
</div>

{% include atelier/ornament.liquid %}
