<script setup lang="ts">
import { ChevronDown, FileText, Hash } from 'lucide-vue-next';
import type { KnowledgeSource } from '../types/travel';

defineProps<{
  source: KnowledgeSource;
  index: number;
}>();
</script>

<template>
  <details class="source-card" :open="index === 0">
    <summary>
      <span class="source-number">[{{ index + 1 }}]</span>
      <span class="source-heading">
        <strong>{{ source.title }}</strong>
        <span class="source-file">
          <FileText :size="13" />
          {{ source.source }}
        </span>
      </span>
      <span class="source-score">{{ source.score }}%</span>
      <ChevronDown class="source-chevron" :size="17" />
    </summary>

    <div class="source-detail">
      <p>{{ source.content }}</p>
      <div class="source-id">
        <Hash :size="12" />
        {{ source.id }}
      </div>
    </div>
  </details>
</template>
