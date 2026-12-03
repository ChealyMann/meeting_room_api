<script setup lang="ts">
// Saved messages beside the Protocol's approve note or reject reason (owner, 3 Dec 2026, look C):
// a click puts a message into the note (once: a message already there is not added again), with
// no add or in-note marks on the rows (owner, 3 Dec 2026). Mine come first, then the
// ones the other Protocols of the same province/city saved (read only, with who saved them). Only my
// own can be deleted, asked on the row itself in one quiet line. The note typed in the box can be kept as a new one.
import { BookmarkPlus, CircleAlert, Search, Trash2, UserRound } from 'lucide-vue-next'
import { computed, nextTick, onMounted, ref, useId } from 'vue'

import { api } from '../../api'
import { ApiError } from '../../api/errors'
import { deleteReviewMessage, listReviewMessages, saveReviewMessage } from '../../api/reviewMessages'
import type { ReviewMessageOut } from '../../api/types'

type Kind = 'APPROVE' | 'REJECT'

const props = defineProps<{
  /** The dialog's decision: the list shows only its messages, and a saved note is for it
   *  (owner, 3 Dec 2026: no Approve / Reject switch). */
  action: 'approve' | 'reject'
  /** The note's longest length (the dialog's counter). */
  max: number
  /** While the decision is being sent. */
  disabled?: boolean
}>()
const note = defineModel<string>('note', { required: true })
/** A message was picked: the dialog puts the caret back in the box. */
const emit = defineEmits<{ picked: [] }>()

const REASON_MIN = 5
const LABEL_MAX = 60

const headId = useId()
const items = ref<ReviewMessageOut[] | null>(null)
const loadFailed = ref(false)
const q = ref('')
const asking = ref<number | null>(null)
const deleting = ref(false)
const saving = ref(false)
const problem = ref('')
/** The row just saved, tinted for a moment like a saved table row. */
const fresh = ref<number | null>(null)

async function load() {
  loadFailed.value = false
  try {
    items.value = (await listReviewMessages(api)).items
  } catch {
    loadFailed.value = true
  }
}
onMounted(load)

const ownKind = computed<Kind>(() => (props.action === 'reject' ? 'REJECT' : 'APPROVE'))
const lines = computed(() => note.value.split('\n').map((line) => line.trim()))
const inNote = (m: ReviewMessageOut) => lines.value.includes(m.text)

const matching = computed(() => {
  const words = q.value.trim().toLowerCase()
  if (!items.value) return []
  if (!words) return items.value
  return items.value.filter((m) => `${m.label} ${m.text} ${m.author.name_en}`.toLowerCase().includes(words))
})
const shown = computed(() => matching.value.filter((m) => m.kind === ownKind.value))
const mine = computed(() => shown.value.filter((m) => m.mine))
const team = computed(() => shown.value.filter((m) => !m.mine))
const hasAny = computed(() => (items.value ?? []).some((m) => m.kind === ownKind.value))

function pick(m: ReviewMessageOut) {
  problem.value = ''
  asking.value = null
  if (!inNote(m)) {
    const before = note.value.replace(/\s+$/, '')
    const next = before ? `${before}\n${m.text}` : m.text
    if ([...next].length > props.max) {
      problem.value = `The note is full (${props.max} characters). Remove some text first.`
      return
    }
    note.value = next
  }
  emit('picked')
}
/** The name alone when it says the same as the text ("Look good" / "Look good"). */
const sameWords = (m: ReviewMessageOut) => m.label.trim().toLowerCase() === m.text.trim().toLowerCase()

// --- Keep the typed note -------------------------------------------------------------------

const typed = computed(() => note.value.trim())
const savedAlready = computed(() =>
  (items.value ?? []).some((m) => m.mine && m.kind === ownKind.value && m.text === typed.value),
)
const saveBlock = computed(() => {
  if (!typed.value) return 'Write a note first, then keep it here.'
  if (ownKind.value === 'REJECT' && [...typed.value].length < REASON_MIN) return `A reason needs at least ${REASON_MIN} characters.`
  if (savedAlready.value) return 'This note is saved already.'
  return ''
})

/** The note's first line, cut at a word to fit the list. */
function labelOf(text: string): string {
  const first = text.split('\n')[0]!.trim()
  if ([...first].length <= LABEL_MAX) return first
  const cut = first.slice(0, LABEL_MAX - 1)
  const space = cut.lastIndexOf(' ')
  return `${(space > 20 ? cut.slice(0, space) : cut).trimEnd()}…`
}

async function keep() {
  if (saveBlock.value || saving.value) return
  saving.value = true
  problem.value = ''
  try {
    const saved = await saveReviewMessage(api, { kind: ownKind.value, label: labelOf(typed.value), text: typed.value })
    items.value = [saved, ...(items.value ?? [])]
    q.value = ''
    fresh.value = saved.id
  } catch (error) {
    problem.value = error instanceof ApiError ? error.message : 'The message could not be saved.'
  } finally {
    saving.value = false
  }
}

// --- Delete my own --------------------------------------------------------------------------

const root = ref<HTMLElement | null>(null)
async function ask(m: ReviewMessageOut) {
  problem.value = ''
  asking.value = m.id
  await nextTick()
  root.value?.querySelector<HTMLElement>('.m-confirm .m-ask-btn')?.focus()
}

async function remove(m: ReviewMessageOut) {
  deleting.value = true
  problem.value = ''
  try {
    await deleteReviewMessage(api, m.id)
    items.value = (items.value ?? []).filter((x) => x.id !== m.id)
    asking.value = null
  } catch (error) {
    problem.value = error instanceof ApiError ? error.message : 'The message could not be deleted.'
  } finally {
    deleting.value = false
  }
}
</script>

<template>
  <aside ref="root" class="messages" :aria-labelledby="headId">
    <div class="m-head">
      <h3 :id="headId">Saved messages</h3>
      <label class="m-search">
        <span class="sr-only">Search saved messages</span>
        <Search aria-hidden="true" />
        <input v-model="q" class="input" type="search" placeholder="Search messages" />
      </label>
    </div>

    <div class="m-list">
      <div v-if="!items && !loadFailed" class="m-loading" aria-hidden="true">
        <div v-for="n in 3" :key="n" class="m-skel">
          <span class="skeleton-bar" style="width: 46%" />
          <span class="skeleton-bar" style="width: 88%" />
        </div>
      </div>

      <div v-else-if="loadFailed" class="m-note">
        <p>Saved messages could not load. You can still write a note.</p>
        <button type="button" class="btn quiet" @click="load">Try again</button>
      </div>

      <template v-else>
        <section v-for="group in [{ key: 'mine', name: 'Mine', rows: mine }, { key: 'team', name: 'Team', rows: team }]" v-show="group.rows.length" :key="group.key" class="m-group">
          <h4>{{ group.name }} <span class="num">{{ String(group.rows.length).padStart(2, '0') }}</span></h4>
          <ul>
            <li v-for="m in group.rows" :key="m.id" class="m-row" :class="{ fresh: fresh === m.id, asking: asking === m.id }">
              <div v-if="asking === m.id" class="m-confirm" role="group" :aria-label="`Delete ${m.label}?`">
                <p><span class="m-label">{{ m.label }}</span><span class="m-ask">Delete this message?</span></p>
                <button type="button" class="m-ask-btn" :disabled="deleting" @click="asking = null">Keep</button>
                <button type="button" class="m-ask-btn del" :disabled="deleting" @click="remove(m)">
                  {{ deleting ? 'Deleting' : 'Delete' }}
                </button>
              </div>
              <template v-else>
                <button type="button" class="m-pick" :disabled="disabled" @click="pick(m)">
                  <span class="m-label">{{ m.label }}</span>
                  <span v-if="!sameWords(m)" class="m-text">{{ m.text }}</span>
                  <span v-if="!m.mine" class="m-by"><UserRound aria-hidden="true" />{{ m.author.name_en }}</span>
                </button>
                <button
                  v-if="m.mine"
                  type="button"
                  class="icon-btn m-bin"
                  :aria-label="`Delete ${m.label}`"
                  :disabled="disabled"
                  @click="ask(m)"
                >
                  <Trash2 aria-hidden="true" />
                </button>
              </template>
            </li>
          </ul>
        </section>

        <div v-if="!shown.length" class="m-note">
          <template v-if="q.trim() && hasAny">
            <p>No message matches “{{ q.trim() }}”.</p>
            <button type="button" class="btn quiet" @click="q = ''">Clear search</button>
          </template>
          <p v-else>
            No {{ action === 'approve' ? 'approve notes' : 'reject reasons' }} saved yet. Write one in the box, then
            keep it with the button below.
          </p>
        </div>
      </template>
    </div>

    <div class="m-keep">
      <p v-if="problem" class="m-problem" role="alert"><CircleAlert aria-hidden="true" />{{ problem }}</p>
      <button
        type="button"
        class="btn quiet m-keep-btn"
        :class="{ busy: saving }"
        :disabled="!!saveBlock || saving || disabled || !items"
        :title="saveBlock || undefined"
        @click="keep"
      >
        <span v-if="saving" class="spin" aria-hidden="true" />
        <BookmarkPlus v-else aria-hidden="true" />
        {{ saving ? 'Saving' : 'Keep this note as a message' }}
      </button>
    </div>
  </aside>
</template>

<style scoped>
.messages {
  display: flex;
  flex-direction: column;
  min-height: 0;
  background: var(--color-paper);
}
.m-head {
  display: grid;
  gap: 10px;
  padding: 22px 16px 12px;
}
h3 {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
}
.m-search {
  position: relative;
}
.m-search svg.lucide {
  position: absolute;
  top: 50%;
  left: 10px;
  width: 16px;
  height: 16px;
  transform: translateY(-50%);
  color: var(--color-intaglio);
  pointer-events: none;
}
.m-search .input {
  width: 100%;
  padding-left: 34px;
}

.num {
  font-family: var(--font-mono);
  font-size: 11.5px;
  font-variant-numeric: tabular-nums;
}

.m-list {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  border-top: 1px solid var(--color-rule);
}
.m-group h4 {
  position: sticky;
  top: 0;
  z-index: 1;
  display: flex;
  justify-content: space-between;
  margin: 0;
  padding: 10px 16px 6px;
  background: var(--color-paper);
  color: var(--color-intaglio);
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
.m-group ul {
  margin: 0;
  padding: 0;
  list-style: none;
}
.m-row {
  position: relative;
  border-bottom: 1px solid var(--color-rule);
}
.m-group ul .m-row:first-child {
  border-top: 1px solid var(--color-rule);
}
.m-row.fresh {
  animation: m-saved 2.4s ease-out;
}
@keyframes m-saved {
  from {
    background: var(--color-saved-tint);
  }
  to {
    background: transparent;
  }
}
.m-pick {
  display: grid;
  gap: 3px;
  width: 100%;
  padding: 10px 48px 10px 16px;
  border: 0;
  background: transparent;
  color: var(--color-ink);
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: background-color 120ms ease;
}
.m-pick:hover:not([disabled]) {
  background: var(--color-sheet);
}
.m-pick:focus-visible {
  outline: 2px solid var(--color-crimson);
  outline-offset: -2px;
}
.m-pick[disabled] {
  cursor: not-allowed;
  opacity: 0.6;
}
.m-label {
  font-size: 13.5px;
  font-weight: 500;
  line-height: 1.4;
  overflow-wrap: anywhere;
}
.m-text {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  color: var(--color-intaglio);
  font-size: 12.5px;
  line-height: 1.45;
  overflow-wrap: anywhere;
}
.m-by {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  margin-top: 2px;
  color: var(--color-intaglio);
  font-size: 12px;
}
.m-by svg.lucide {
  flex-shrink: 0;
  width: 13px;
  height: 13px;
}
.m-bin {
  position: absolute;
  top: 6px;
  right: 8px;
}
.m-bin svg.lucide {
  width: 16px;
  height: 16px;
}
.m-bin[disabled] {
  cursor: not-allowed;
  opacity: 0.45;
}

/* Asked on the row in one quiet line: the row takes the error-field tint, its name stays, and
   two text buttons sit where the bin was. No box inside the row. */
.m-row.asking {
  background: var(--color-error-field);
}
.m-confirm {
  display: flex;
  align-items: center;
  gap: 4px;
  min-height: 52px;
  padding: 8px 8px 8px 16px;
}
.m-confirm p {
  display: grid;
  flex: 1 1 auto;
  min-width: 0;
  margin: 0;
}
.m-confirm .m-label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.m-ask {
  color: var(--color-crimson);
  font-size: 12.5px;
}
.m-ask-btn {
  height: 32px;
  padding: 0 10px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--color-intaglio);
  font: 500 13px var(--font-sans);
  cursor: pointer;
  transition:
    background-color 140ms ease,
    color 140ms ease;
}
.m-ask-btn:hover:not([disabled]) {
  background: var(--color-sheet);
  color: var(--color-ink);
}
.m-ask-btn.del {
  color: var(--color-crimson);
}
.m-ask-btn.del:hover:not([disabled]) {
  background: var(--color-crimson-wash);
  color: var(--color-crimson);
}
.m-ask-btn[disabled] {
  cursor: not-allowed;
  opacity: 0.45;
}

.m-loading {
  display: grid;
}
.m-skel {
  display: grid;
  gap: 8px;
  padding: 14px 16px;
  border-bottom: 1px solid var(--color-rule);
}
.m-note {
  display: grid;
  justify-items: start;
  gap: 8px;
  padding: 16px;
}
.m-note p {
  margin: 0;
  color: var(--color-intaglio);
  font-size: 13px;
  line-height: 1.5;
}

.m-keep {
  display: grid;
  gap: 8px;
  padding: 10px 12px;
  border-top: 1px solid var(--color-rule);
}
.m-keep-btn {
  justify-self: start;
}
.m-keep-btn svg.lucide {
  width: 16px;
  height: 16px;
}
.m-problem {
  display: flex;
  gap: 6px;
  margin: 0 4px;
  color: var(--color-crimson);
  font-size: 12px;
  line-height: 1.45;
}
.m-problem svg.lucide {
  flex-shrink: 0;
  width: 14px;
  height: 14px;
  margin-top: 1px;
}
</style>
