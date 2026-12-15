export function createWebMarketplaceSearch({request, criteria, update, valid=()=>true}) {
  let enabled = false;
  let timer;
  let generation = 0;
  let key;
  let activeCriteria;
  let seenCursors = new Set();
  let items = [];
  let cursor;
  let pending = false;
  let failed = false;

  function refresh({immediate = false, force = false} = {}) {
    if (!enabled) return;
    if(!valid()){invalidate();update();return;}
    // Snapshot mutable UI filters before the debounce or pagination request.
    const nextKey = JSON.stringify(criteria());
    const input = JSON.parse(nextKey);
    if (nextKey === key && !force) return;
    key = nextKey;
    activeCriteria = input;
    seenCursors = new Set();
    clearTimeout(timer);
    generation++;
    pending = true;
    failed = false;
    items = [];
    cursor = undefined;
    update();
    if (immediate) void load(input, generation);
    else timer = setTimeout(() => void load(input, generation), 260);
  }

  async function load(input, version, pageCursor) {
    try {
      const page = await request('searchListings', pageCursor ? {...input, cursor: pageCursor} : input);
      if (!enabled || version !== generation) return;
      if (!Array.isArray(page?.items) || (page.nextCursor != null && (typeof page.nextCursor !== 'string' || !page.nextCursor || page.nextCursor === pageCursor || seenCursors.has(page.nextCursor)))) throw new Error('Invalid search response');
      const unique = new Map(items.map(item => [item.id, item]));
      for (const item of page.items) {
        if (item?.id && item.status === 'active' && item.category === 'vehicles') unique.set(item.id, item);
      }
      items = [...unique.values()];
      cursor = page.nextCursor || undefined;
      if(cursor)seenCursors.add(cursor);
    } catch (error) {
      if (!enabled || version !== generation) return;
      if (pageCursor && (error?.details?.reason === 'cursor-expired' || error?.details?.reason === 'cursor-invalid')) cursor = undefined;
      failed = true;
    }
    if (!enabled || version !== generation) return;
    pending = false;
    update();
  }

  function more() {
    if (!enabled || pending) return;
    if(!valid()){invalidate();update();return;}
    if(JSON.stringify(criteria())!==key){refresh({immediate:true});return;}
    if (!cursor && failed) {
      refresh({immediate: true, force: true});
      return;
    }
    if (!cursor) return;
    pending = true;
    failed = false;
    update();
    void load(activeCriteria, generation, cursor);
  }

  function invalidate(){
    clearTimeout(timer);generation++;key=cursor=activeCriteria=undefined;seenCursors.clear();items=[];pending=failed=false;
  }

  function setEnabled(value) {
    if (enabled === value) return;
    enabled = value;
    if (enabled) refresh({immediate: true});
    else {
      clearTimeout(timer);
      generation++;
      key = cursor = activeCriteria = undefined;
      seenCursors.clear();
      items = [];
      pending = failed = false;
      update();
    }
  }

  return {setEnabled, refresh, more, invalidate, get enabled() { return enabled; }, get items() { return items; },
    get pending() { return pending; }, get failed() { return failed; }, get hasMore() { return Boolean(cursor); }};
}
