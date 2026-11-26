(() => {
  "use strict";

  const FIELD_LABELS = {
    sale_id: "รหัสขาย",
    date: "วันที่",
    product_name: "สินค้า",
    brand: "แบรนด์",
    category: "ประเภทสินค้า",
    quantity_sold: "จำนวนที่ขาย",
    unit_price_baht: "ราคาขายต่อชิ้น",
    unit_cost_baht: "ต้นทุนต่อชิ้น",
    stock_after_sale: "สต็อกหลังขาย",
  };
  const PAGE_LABELS = {
    overview: "ภาพรวมร้าน",
    records: "รายการขาย",
    inventory: "สินค้าและสต็อก",
    quality: "คุณภาพข้อมูล",
    insights: "ข้อค้นพบ",
    guide: "คู่มือข้อมูล",
  };
  const COLORS = ["#2563eb", "#0ea5e9", "#f59e0b", "#10b981", "#f97316", "#8b5cf6", "#ec4899"];
  const PRODUCT_PHOTOS = [
    {
      brand: "Xiaomi",
      model: "xiaomi 15 ultra",
      src: "assets/products/xiaomi-15-ultra.jpg",
      alt: "ด้านหลัง Xiaomi 15 Ultra สีเงิน",
      title: "Xiaomi 15 Ultra 002",
      creator: "毕明明",
      source: "https://commons.wikimedia.org/wiki/File:Xiaomi_15_Ultra_002.jpg",
      license: "CC BY-SA 4.0",
      licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    },
    {
      brand: "OPPO",
      model: "find x8 pro",
      src: "assets/products/oppo-find-x8-pro.png",
      alt: "ด้านหลัง OPPO Find X8 Pro สีขาว",
      title: "OPPO Find X8 Pro white back",
      creator: "X-SHLIED",
      source: "https://commons.wikimedia.org/wiki/File:OPPO_Find_X8_Pro_white_back.png",
      license: "CC BY 4.0",
      licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
    },
    {
      brand: "Samsung",
      model: "galaxy s25 ultra",
      src: "assets/products/samsung-galaxy-s25-ultra.jpg",
      alt: "ด้านหลัง Samsung Galaxy S25 Ultra สี Titanium Silver Blue",
      title: "Samsung Galaxy S25 Ultra",
      creator: "Jakub CA",
      source: "https://commons.wikimedia.org/wiki/File:Samsung_Galaxy_S25_Ultra.jpg",
      license: "CC BY 4.0",
      licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
    },
  ];
  const state = {
    page: "overview",
    filters: { from: "2025-01-01", to: "2025-03-31", brand: "", category: "", search: "" },
    inventoryFilters: { brand: "", category: "", search: "" },
    rows: [],
    sort: { key: "date", direction: -1 },
    recordPage: 1,
    issuePage: 1,
    pageSize: 10,
    qualityFilter: "all",
    productModalTrigger: null,
    ready: false,
  };

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const number = (value) => (value === "" || value == null ? null : Number(value));
  const fmt = (value, digits = 0) =>
    value == null || !Number.isFinite(value)
      ? "—"
      : new Intl.NumberFormat("th-TH", { maximumFractionDigits: digits, minimumFractionDigits: 0 }).format(value);
  const money = (value) => (Number.isFinite(value) ? `฿${fmt(value)}` : "—");
  const escapeHtml = (value) =>
    String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  const productPhotoFor = (name, brand) => {
    const normalizedName = String(name ?? "").toLowerCase();
    return PRODUCT_PHOTOS.find((photo) => photo.brand === brand && normalizedName.includes(photo.model)) || null;
  };
  const photoAttribution = (photo, className) => `
    <span class="photo-attribution ${className}">
      <a href="${photo.source}" target="_blank" rel="noopener noreferrer">${escapeHtml(photo.title)} — ${escapeHtml(photo.creator)}</a>
      <a href="${photo.licenseUrl}" target="_blank" rel="noopener noreferrer">${escapeHtml(photo.license)}</a>
    </span>`;
  const validDate = (value) =>
    typeof value === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) &&
    new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
  const addIssue = (row, field, rule, handling) => {
    row.issues.push({ field, rule, handling, value: row[field] });
  };

  function parseRows(source) {
    const seenIds = new Set();
    return source.map((raw, index) => {
      const row = {
        ...raw,
        _index: index,
        _quantity: number(raw.quantity_sold),
        _price: number(raw.unit_price_baht),
        _cost: number(raw.unit_cost_baht),
        _stock: number(raw.stock_after_sale),
        _duplicate: false,
        _validForSales: false,
        _status: "ready",
        issues: [],
      };

      if (!row.sale_id) addIssue(row, "sale_id", "รหัสขายต้องไม่เว้นว่าง", "ไม่นำไปคำนวณยอดขาย");
      else if (seenIds.has(row.sale_id)) {
        row._duplicate = true;
        addIssue(row, "sale_id", "รหัสขายต้องไม่ซ้ำ", "ไม่นำรายการซ้ำไปคำนวณ");
      }
      if (row.sale_id) seenIds.add(row.sale_id);
      if (!validDate(row.date)) addIssue(row, "date", "วันที่ต้องเป็นวันที่จริงรูปแบบ YYYY-MM-DD", "ไม่นำไปคำนวณตามช่วงวันที่");
      if (!row.product_name) addIssue(row, "product_name", "ชื่อสินค้าต้องไม่เว้นว่าง", "ไม่นำรายการไปคำนวณยอดขาย");
      if (!row.brand) addIssue(row, "brand", "แบรนด์ต้องไม่เว้นว่าง", "ไม่นำไปคำนวณตามแบรนด์");
      if (!row.category) addIssue(row, "category", "ประเภทสินค้าต้องไม่เว้นว่าง", "ไม่นำไปคำนวณตามประเภท");

      if (row._quantity == null || !Number.isInteger(row._quantity) || row._quantity <= 0) {
        addIssue(row, "quantity_sold", "จำนวนขายต้องเป็นจำนวนเต็มมากกว่า 0", "ไม่นำไปคำนวณยอดขายและต้นทุน");
      }
      if (row._price == null || !Number.isFinite(row._price) || row._price < 0) {
        addIssue(row, "unit_price_baht", "ราคาขายต้องเป็นตัวเลขไม่ติดลบ", "ไม่นำไปคำนวณยอดขายและกำไร");
      }
      if (row._cost == null || !Number.isFinite(row._cost) || row._cost < 0) {
        addIssue(row, "unit_cost_baht", "ต้นทุนต้องเป็นตัวเลขไม่ติดลบ", "ไม่นำไปคำนวณต้นทุนและกำไร");
      }
      if (row._stock == null || !Number.isInteger(row._stock) || row._stock < 0) {
        addIssue(row, "stock_after_sale", "สต็อกต้องเป็นจำนวนเต็มไม่ติดลบ", "ไม่นำไปคำนวณสต็อกล่าสุด");
      }

      row._validForSales =
        !row._duplicate &&
        validDate(row.date) &&
        Boolean(row.product_name && row.brand && row.category) &&
        Number.isInteger(row._quantity) &&
        row._quantity > 0 &&
        Number.isFinite(row._price) &&
        row._price >= 0 &&
        Number.isFinite(row._cost) &&
        row._cost >= 0;
      row._review = row._validForSales && row._cost > row._price;
      row._status = row.issues.length ? "invalid" : row._review ? "review" : "ready";
      if (row._review) {
        row.issues.push({
          field: "unit_cost_baht",
          value: row.unit_cost_baht,
          rule: "ต้นทุนต่อชิ้นสูงกว่าราคาขาย",
          handling: "นำไปคำนวณตามค่าที่ระบุและควรตรวจสอบราคา/โปรโมชั่น",
        });
      }
      return row;
    });
  }

  function filteredRows() {
    const { from, to, brand, category, search } = state.filters;
    const query = search.trim().toLocaleLowerCase("th");
    if (from && to && from > to) return [];
    return state.rows.filter((row) => {
      if (!validDate(row.date)) return false;
      if (from && row.date < from) return false;
      if (to && row.date > to) return false;
      if (brand && row.brand !== brand) return false;
      if (category && row.category !== category) return false;
      if (query && !`${row.sale_id} ${row.product_name} ${row.brand}`.toLocaleLowerCase("th").includes(query)) return false;
      return true;
    });
  }

  function validSalesRows(rows) {
    return rows.filter((row) => row._validForSales);
  }

  function setText(id, value) {
    const element = document.getElementById(id);
    if (element) element.textContent = value;
  }

  function addSelectOptions(id, values, placeholder) {
    const select = document.getElementById(id);
    if (!select) return;
    const selected = select.value;
    select.innerHTML = `<option value="">${escapeHtml(placeholder)}</option>` + values.map((value) => `<option value="${escapeHtml(value)}">${escapeHtml(value)}</option>`).join("");
    if (values.includes(selected)) select.value = selected;
  }

  function populateSelects() {
    const brands = [...new Set(state.rows.map((row) => row.brand).filter(Boolean))].sort((a, b) => a.localeCompare(b, "th"));
    const categories = [...new Set(state.rows.map((row) => row.category).filter(Boolean))].sort((a, b) => a.localeCompare(b, "th"));
    ["filter-brand", "record-brand", "inventory-brand"].forEach((id) => addSelectOptions(id, brands, "ทุกแบรนด์"));
    ["filter-category", "record-category", "inventory-category"].forEach((id) => addSelectOptions(id, categories, "ทุกประเภท"));
  }

  function updateFilterControls() {
    ["filter", "record"].forEach((prefix) => {
      const suffixes = { from: "from", to: "to", brand: "brand", category: "category", search: "search" };
      Object.entries(suffixes).forEach(([key, suffix]) => {
        const element = document.getElementById(`${prefix}-${suffix}`);
        if (element && element.value !== state.filters[key]) element.value = state.filters[key];
      });
    });
  }

  function bindFilters() {
    const links = {
      from: ["filter-from", "record-from"],
      to: ["filter-to", "record-to"],
      brand: ["filter-brand", "record-brand"],
      category: ["filter-category", "record-category"],
      search: ["filter-search", "record-search"],
    };
    Object.entries(links).forEach(([key, ids]) => {
      ids.forEach((id) => {
        const input = document.getElementById(id);
        input.addEventListener("input", () => {
          state.filters[key] = input.value;
          state.recordPage = 1;
          updateFilterControls();
          render();
        });
        input.addEventListener("change", () => {
          state.filters[key] = input.value;
          state.recordPage = 1;
          updateFilterControls();
          render();
        });
      });
    });
  }

  function showBanner(message, isError) {
    const banner = $("#status-banner");
    banner.textContent = message;
    banner.classList.toggle("hidden", !message);
    banner.classList.toggle("error-banner", Boolean(isError));
  }

  function renderPeriod() {
    const from = state.filters.from || "เริ่มต้น";
    const to = state.filters.to || "ล่าสุด";
    setText("top-period-label", `${from} — ${to}`);
    setText("overview-date", `${from} — ${to}`);
    if (state.filters.from && state.filters.to && state.filters.from > state.filters.to) {
      showBanner("วันที่เริ่มต้นต้องไม่อยู่หลังวันที่สิ้นสุด", true);
    } else {
      showBanner("", false);
    }
  }

  function renderKpis(rows) {
    const valid = validSalesRows(rows);
    const revenue = valid.reduce((total, row) => total + row._quantity * row._price, 0);
    const cost = valid.reduce((total, row) => total + row._quantity * row._cost, 0);
    const units = valid.reduce((total, row) => total + row._quantity, 0);
    const profit = revenue - cost;
    setText("kpi-revenue", money(revenue));
    setText("kpi-revenue-count", `${valid.length} รายการที่ตรวจสอบได้`);
    setText("kpi-units", fmt(units));
    setText("kpi-units-count", `${valid.length} รายการขาย`);
    setText("kpi-transactions", fmt(valid.length));
    setText("kpi-cost", money(cost));
    setText("kpi-cost-count", `${valid.length} รายการที่มีต้นทุน`);
    setText("kpi-profit", money(profit));
    setText("kpi-margin", `อัตรากำไรขั้นต้น ${revenue ? fmt((profit / revenue) * 100, 1) : "0"}%`);

    const inventory = getInventoryRows();
    const selectedInventory = inventory.filter((item) => (!state.filters.brand || item.brand === state.filters.brand) && (!state.filters.category || item.category === state.filters.category));
    const stockTotal = selectedInventory.reduce((total, item) => total + item.stock, 0);
    setText("kpi-stock", fmt(stockTotal));
    setText("kpi-stock-count", `${selectedInventory.length} รุ่น · ภาพล่าสุด`);
    setText("filter-result-count", `${rows.length} รายการขาย`);
    setText("record-result-count", `${rows.length} รายการขาย`);
    setText("nav-record-count", fmt(state.rows.length));
  }

  function getInventoryRows() {
    const latestByProduct = new Map();
    state.rows.forEach((row) => {
      if (
        row._duplicate ||
        !validDate(row.date) ||
        !row.product_name ||
        !row.brand ||
        !row.category ||
        !Number.isInteger(row._stock) ||
        row._stock < 0 ||
        !Number.isFinite(row._price) ||
        !Number.isFinite(row._cost)
      ) return;
      const current = latestByProduct.get(row.product_name);
      if (!current || row.date > current.date || (row.date === current.date && row._index > current._index)) {
        latestByProduct.set(row.product_name, {
          name: row.product_name,
          brand: row.brand,
          category: row.category,
          price: row._price,
          cost: row._cost,
          stock: row._stock,
          date: row.date,
        });
      }
    });
    return [...latestByProduct.values()].sort((a, b) => a.name.localeCompare(b.name, "th"));
  }

  function chartScaleMax(value) {
    if (!value || value <= 0) return 1;
    const magnitude = 10 ** Math.floor(Math.log10(value));
    const normalized = value / magnitude;
    const step = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
    return step * magnitude;
  }

  function smoothLine(points) {
    if (points.length < 2) return "";
    return points.reduce((path, point, index) => {
      if (index === 0) return `M ${point.x} ${point.y}`;
      const previous = points[index - 1];
      const beforePrevious = points[index - 2] || previous;
      const next = points[index + 1] || point;
      const controlOneX = previous.x + (point.x - beforePrevious.x) / 6;
      const controlOneY = previous.y + (point.y - beforePrevious.y) / 6;
      const controlTwoX = point.x - (next.x - previous.x) / 6;
      const controlTwoY = point.y - (next.y - previous.y) / 6;
      return `${path} C ${controlOneX} ${controlOneY}, ${controlTwoX} ${controlTwoY}, ${point.x} ${point.y}`;
    }, "");
  }

  function dateLabel(value) {
    const parsed = new Date(`${value}T00:00:00`);
    return new Intl.DateTimeFormat("th-TH", { day: "numeric", month: "short" }).format(parsed);
  }

  function renderTrendChart(rows) {
    const sales = validSalesRows(rows);
    const { from, to } = state.filters;
    const start = validDate(from) ? new Date(`${from}T00:00:00Z`) : new Date(`${sales[0]?.date || "2025-01-01"}T00:00:00Z`);
    const grouped = new Map();
    sales.forEach((row) => {
      const date = new Date(`${row.date}T00:00:00Z`);
      const week = Math.floor((date - start) / (7 * 86400000));
      const key = `${week}`;
      const current = grouped.get(key) || { week, date: row.date, value: 0 };
      current.value += row._quantity * row._price;
      if (row.date < current.date) current.date = row.date;
      grouped.set(key, current);
    });
    const pointsData = [...grouped.values()].sort((a, b) => a.week - b.week);
    const container = $("#trend-chart");
    if (!pointsData.length) {
      container.innerHTML = '<div class="chart-empty">ไม่มีรายการขายที่ใช้แสดงในช่วงนี้</div>';
      return;
    }
    const width = 800;
    const height = 306;
    const pad = { top: 24, right: 28, bottom: 42, left: 70 };
    const plotWidth = width - pad.left - pad.right;
    const plotHeight = height - pad.top - pad.bottom;
    const max = chartScaleMax(Math.max(...pointsData.map((item) => item.value)));
    const points = pointsData.map((item, index) => ({
      ...item,
      x: pad.left + (pointsData.length === 1 ? plotWidth / 2 : (index / (pointsData.length - 1)) * plotWidth),
      y: pad.top + plotHeight - (item.value / max) * plotHeight,
    }));
    const line = smoothLine(points);
    const area = `${line} L ${points[points.length - 1].x} ${pad.top + plotHeight} L ${points[0].x} ${pad.top + plotHeight} Z`;
    const grid = Array.from({ length: 5 }, (_, index) => {
      const value = (max / 4) * index;
      const y = pad.top + plotHeight - (plotHeight / 4) * index;
      return `<line x1="${pad.left}" x2="${width - pad.right}" y1="${y}" y2="${y}" class="chart-gridline"/><text x="${pad.left - 12}" y="${y + 4}" text-anchor="end" class="chart-axis-label">${escapeHtml(fmt(value))}</text>`;
    }).join("");
    const labels = points.map((point, index) => {
      if (points.length > 10 && index % Math.ceil(points.length / 7) !== 0 && index !== points.length - 1) return "";
      return `<text x="${point.x}" y="${height - 12}" text-anchor="middle" class="chart-axis-label">${escapeHtml(dateLabel(point.date))}</text>`;
    }).join("");
    const dots = points.map((point) => `<circle cx="${point.x}" cy="${point.y}" r="3.8" class="chart-point"><title>${escapeHtml(dateLabel(point.date))}: ${escapeHtml(money(point.value))}</title></circle>`).join("");
    container.innerHTML = `<svg viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" aria-label="ยอดขายรายสัปดาห์">${grid}<path d="${area}" class="chart-area-fill"/><path d="${line}" class="chart-trend-line"/>${dots}${labels}</svg>`;
  }

  function renderBrandChart(rows) {
    const totals = new Map();
    validSalesRows(rows).forEach((row) => totals.set(row.brand, (totals.get(row.brand) || 0) + row._quantity * row._price));
    const sorted = [...totals.entries()].sort((a, b) => b[1] - a[1]);
    const max = sorted[0]?.[1] || 1;
    $("#brand-chart").innerHTML = sorted.length
      ? sorted.map(([brand, value], index) => `<div class="brand-bar-row"><div class="brand-bar-label"><span>${escapeHtml(brand)}</span><b>${escapeHtml(money(value))}</b></div><div class="brand-bar-track"><i style="width:${Math.max(3, (value / max) * 100)}%;--bar-color:${COLORS[index % COLORS.length]}"></i></div></div>`).join("")
      : '<div class="chart-empty">ไม่มีข้อมูลยอดขายสำหรับกราฟนี้</div>';
  }

  function renderCategoryChart(rows) {
    const summary = new Map();
    validSalesRows(rows).forEach((row) => {
      const item = summary.get(row.category) || { revenue: 0, units: 0 };
      item.revenue += row._quantity * row._price;
      item.units += row._quantity;
      summary.set(row.category, item);
    });
    const entries = [...summary.entries()].sort((a, b) => b[1].revenue - a[1].revenue);
    const max = entries[0]?.[1].revenue || 1;
    $("#category-chart").innerHTML = entries.length
      ? entries.map(([category, item], index) => `<div class="category-row"><div class="category-row-top"><span><i style="--bar-color:${COLORS[index % COLORS.length]}"></i>${escapeHtml(category)}</span><b>${escapeHtml(money(item.revenue))}</b></div><div class="category-track"><i style="width:${Math.max(3, (item.revenue / max) * 100)}%;--bar-color:${COLORS[index % COLORS.length]}"></i></div><small>${fmt(item.units)} เครื่อง / ชิ้น</small></div>`).join("")
      : '<div class="chart-empty">ไม่มีข้อมูลตามตัวกรอง</div>';
  }

  function renderQuickInsights(rows) {
    const sales = validSalesRows(rows);
    const brandTotals = new Map();
    sales.forEach((row) => brandTotals.set(row.brand, (brandTotals.get(row.brand) || 0) + row._quantity * row._price));
    const topBrand = [...brandTotals.entries()].sort((a, b) => b[1] - a[1])[0];
    const topProductTotals = new Map();
    sales.forEach((row) => topProductTotals.set(row.product_name, (topProductTotals.get(row.product_name) || 0) + row._quantity));
    const topProduct = [...topProductTotals.entries()].sort((a, b) => b[1] - a[1])[0];
    const inventory = getInventoryRows().filter((item) => (!state.filters.brand || item.brand === state.filters.brand) && (!state.filters.category || item.category === state.filters.category));
    const lowStock = inventory.filter((item) => item.stock <= 10).length;
    const revenue = sales.reduce((total, row) => total + row._quantity * row._price, 0);
    const cost = sales.reduce((total, row) => total + row._quantity * row._cost, 0);
    const margin = revenue ? ((revenue - cost) / revenue) * 100 : 0;
    const items = [
      { icon: "↗", title: "แบรนด์ทำยอดขายสูงสุด", value: topBrand ? `${topBrand[0]} · ${money(topBrand[1])}` : "ยังไม่มีข้อมูล", text: "จากรายการที่ผ่านการตรวจสอบ" },
      { icon: "▣", title: "รุ่นขายได้มากที่สุด", value: topProduct ? `${topProduct[0]} · ${fmt(topProduct[1])} ชิ้น` : "ยังไม่มีข้อมูล", text: "จำนวนขายรวมในช่วงที่เลือก" },
      { icon: "◇", title: "รุ่นที่ควรเช็กสต็อก", value: `${fmt(lowStock)} รุ่น`, text: "มีสต็อกล่าสุดไม่เกิน 10 ชิ้น" },
      { icon: "%", title: "อัตรากำไรขั้นต้น", value: `${fmt(margin, 1)}%`, text: "ยังไม่หักค่าใช้จ่ายในการดำเนินงาน" },
    ];
    $("#quick-insights").innerHTML = items.map((item) => `<div class="quick-insight"><span class="quick-icon">${item.icon}</span><div><small>${escapeHtml(item.title)}</small><b>${escapeHtml(item.value)}</b><span>${escapeHtml(item.text)}</span></div></div>`).join("");
  }

  function renderFeaturedProducts(rows) {
    const products = new Map();
    validSalesRows(rows).forEach((row) => {
      const product = products.get(row.product_name) || {
        name: row.product_name,
        brand: row.brand,
        category: row.category,
        units: 0,
        revenue: 0,
      };
      product.units += row._quantity;
      product.revenue += row._quantity * row._price;
      products.set(row.product_name, product);
    });
    const featured = [...products.values()]
      .sort((a, b) => b.revenue - a.revenue || b.units - a.units)
      .slice(0, 3);

    $("#featured-products").innerHTML = featured.length
      ? featured.map((product, index) => {
          const deviceType = product.category === "แท็บเล็ต" ? "tablet" : product.category === "อุปกรณ์เสริม" ? "accessory" : "phone";
          const photo = productPhotoFor(product.name, product.brand);
          return `<article class="featured-product">
            <div class="featured-art ${deviceType} tone-${index + 1}${photo ? " has-photo" : ""}">
              <span class="featured-rank">TOP 0${index + 1}</span>
              ${photo
                ? `<img class="featured-photo" src="${photo.src}" alt="${escapeHtml(photo.alt)}" loading="lazy" decoding="async">${photoAttribution(photo, "featured-photo-credit")}`
                : `<span class="featured-glow"></span><span class="featured-device" aria-hidden="true"><i class="featured-camera"><b></b><b></b><b></b></i><i class="featured-screen"></i></span><span class="featured-art-mark">ภาพจำลอง</span>`}
            </div>
            <div class="featured-product-info">
              <div class="featured-product-meta"><span class="featured-brand">${escapeHtml(product.brand)}</span><span class="featured-category">${escapeHtml(product.category)}</span></div>
              <h3>${escapeHtml(product.name)}</h3>
              <div class="featured-product-stats"><div><small>ขายแล้ว</small><b>${fmt(product.units)} ชิ้น</b></div><div><small>ยอดขาย</small><b>${escapeHtml(money(product.revenue))}</b></div></div>
              <button class="featured-action" data-product-name="${escapeHtml(product.name)}" aria-label="ดูรายละเอียด ${escapeHtml(product.name)}">ดูรายละเอียดสินค้า <span>→</span></button>
            </div>
          </article>`;
        }).join("")
      : '<div class="featured-empty">ไม่มีรุ่นขายดีในช่วงที่เลือก</div>';
  }

  function closeProductModal() {
    const modal = $("#product-modal");
    if (modal.classList.contains("hidden")) return;
    modal.classList.add("hidden");
    document.body.classList.remove("modal-open");
    if (state.productModalTrigger instanceof HTMLElement) state.productModalTrigger.focus();
    state.productModalTrigger = null;
  }

  function openProductModal(productName) {
    const sales = validSalesRows(filteredRows()).filter((row) => row.product_name === productName);
    if (!sales.length) {
      showBanner("ไม่พบรายการขายที่ถูกต้องของสินค้านี้ในตัวกรองปัจจุบัน", true);
      return;
    }

    const latestSale = [...sales].sort((a, b) => b.date.localeCompare(a.date) || b._index - a._index)[0];
    const inventory = getInventoryRows().find((item) => item.name === productName);
    const units = sales.reduce((total, row) => total + row._quantity, 0);
    const revenue = sales.reduce((total, row) => total + row._quantity * row._price, 0);
    const cost = sales.reduce((total, row) => total + row._quantity * row._cost, 0);
    const profit = revenue - cost;
    const margin = revenue ? (profit / revenue) * 100 : 0;
    const visualType = latestSale.category === "แท็บเล็ต" ? "tablet" : latestSale.category === "อุปกรณ์เสริม" ? "accessory" : "phone";
    const brandStyle = {
      Apple: "apple",
      Samsung: "samsung",
      Xiaomi: "xiaomi",
      OPPO: "oppo",
      vivo: "vivo",
      realme: "realme",
    }[latestSale.brand] || "generic";
    const photo = productPhotoFor(productName, latestSale.brand);

    $("#product-modal-content").innerHTML = `
      <div class="product-detail-layout">
        <div class="product-detail-visual ${visualType} brand-${brandStyle}${photo ? " has-photo" : ""}">
          <span class="product-visual-label">${photo ? "ภาพถ่ายรุ่นนี้" : "ภาพประกอบสินค้า"}</span>
          ${photo
            ? `<img class="product-real-photo" src="${photo.src}" alt="${escapeHtml(photo.alt)}">`
            : `<span class="detail-device detail-device-rear" aria-hidden="true"><i class="detail-camera"><b></b><b></b><b></b></i></span><span class="detail-device detail-device-front" aria-hidden="true"><i class="detail-screen"></i></span>`}
          <div class="product-visual-caption"><span>${escapeHtml(latestSale.brand)}</span><b>${escapeHtml(productName)}</b></div>
          ${photo ? photoAttribution(photo, "product-photo-credit") : `<small class="product-visual-note">ภาพจำลองประกอบข้อมูล ไม่ใช่ภาพถ่ายสินค้า</small>`}
        </div>
        <div class="product-detail-copy">
          <div class="product-detail-kicker">PRODUCT DETAILS <span>·</span> ${escapeHtml(latestSale.category)}</div>
          <h2 id="product-detail-title">${escapeHtml(productName)}</h2>
          <p class="product-detail-brand">แบรนด์ ${escapeHtml(latestSale.brand)} <span>รุ่นสินค้าตามรายการขาย</span></p>
          <div class="product-detail-price">${money(latestSale._price)}<small>ราคาขายต่อชิ้นล่าสุดในช่วงที่เลือก</small></div>
          <div class="product-detail-stats">
            <div><small>ขายได้ในช่วงที่เลือก</small><b>${fmt(units)} ชิ้น</b></div>
            <div><small>ยอดขายรวม</small><b>${money(revenue)}</b></div>
            <div><small>กำไรขั้นต้นรวม</small><b>${money(profit)}</b><span>อัตรากำไร ${fmt(margin, 1)}%</span></div>
            <div><small>ต้นทุนต่อชิ้นล่าสุด</small><b>${money(latestSale._cost)}</b></div>
            <div><small>สต็อกคงเหลือล่าสุด</small><b>${inventory ? `${fmt(inventory.stock)} ชิ้น` : "ไม่มีข้อมูล"}</b></div>
            <div><small>อัปเดตสต็อก</small><b>${inventory ? formatDate(inventory.date) : "ไม่มีข้อมูล"}</b></div>
          </div>
          <p class="product-detail-note">รายละเอียดอ้างอิงจากข้อมูลตัวอย่างของร้าน ข้อมูลสเปกทางเทคนิค เช่น หน่วยความจำ หน้าจอ และกล้อง ไม่ได้อยู่ในชุดข้อมูลนี้</p>
        </div>
      </div>`;
    state.productModalTrigger = document.activeElement;
    $("#product-modal").classList.remove("hidden");
    document.body.classList.add("modal-open");
    $("#product-modal-close").focus();
  }

  function renderOverview(rows) {
    renderKpis(rows);
    renderTrendChart(rows);
    renderBrandChart(rows);
    renderCategoryChart(rows);
    renderQuickInsights(rows);
    renderFeaturedProducts(rows);
    const hasRows = rows.length > 0;
    $("#empty-state").classList.toggle("hidden", hasRows);
    $("#overview-content").classList.toggle("hidden", !hasRows);
  }

  function formatDate(value) {
    if (!validDate(value)) return "—";
    return new Intl.DateTimeFormat("th-TH", { year: "numeric", month: "short", day: "numeric" }).format(new Date(`${value}T00:00:00`));
  }

  function statusBadge(row) {
    if (row._status === "invalid") return '<span class="status-pill invalid">ผิดกฎ</span>';
    if (row._status === "review") return '<span class="status-pill review">ตรวจสอบ</span>';
    return '<span class="status-pill ready">ปกติ</span>';
  }

  function sortValue(row, key) {
    if (key === "revenue") return row._validForSales ? row._quantity * row._price : -Infinity;
    if (key === "quantity_sold") return row._quantity ?? -Infinity;
    return row[key] ?? "";
  }

  function renderRecords(rows) {
    const sorted = [...rows].sort((a, b) => {
      const left = sortValue(a, state.sort.key);
      const right = sortValue(b, state.sort.key);
      const compare = typeof left === "number" && typeof right === "number" ? left - right : String(left).localeCompare(String(right), "th");
      return compare * state.sort.direction;
    });
    const pageCount = Math.max(1, Math.ceil(sorted.length / state.pageSize));
    state.recordPage = Math.min(state.recordPage, pageCount);
    const start = (state.recordPage - 1) * state.pageSize;
    const pageRows = sorted.slice(start, start + state.pageSize);
    $("#records-body").innerHTML = pageRows.length
      ? pageRows.map((row) => {
          const valid = row._validForSales;
          const revenue = valid ? row._quantity * row._price : null;
          const cost = valid ? row._quantity * row._cost : null;
          return `<tr><td class="mono">${escapeHtml(row.sale_id || "—")}</td><td>${escapeHtml(formatDate(row.date))}</td><td class="product-cell">${escapeHtml(row.product_name || "ไม่ระบุ")}</td><td>${escapeHtml(row.brand || "—")}</td><td>${escapeHtml(row.category || "—")}</td><td class="numeric">${valid ? fmt(row._quantity) : "—"}</td><td class="numeric">${money(revenue)}</td><td class="numeric">${money(cost)}</td><td class="numeric ${valid && revenue - cost < 0 ? "negative-value" : ""}">${valid ? money(revenue - cost) : "—"}</td><td>${statusBadge(row)}</td></tr>`;
        }).join("")
      : '<tr><td colspan="10" class="table-empty">ไม่พบรายการขายตามตัวกรอง</td></tr>';
    setText("records-summary", `${rows.length} รายการที่ตรงกับตัวกรอง`);
    setText("records-page-label", rows.length ? `แสดง ${start + 1}–${Math.min(start + state.pageSize, sorted.length)} จาก ${sorted.length} รายการ` : "ไม่มีรายการ");
    setText("records-page-number", `${state.recordPage} / ${pageCount}`);
    $("#records-prev").disabled = state.recordPage <= 1;
    $("#records-next").disabled = state.recordPage >= pageCount;
  }

  function inventoryMatches(item) {
    const { brand, category, search } = state.inventoryFilters;
    const query = search.trim().toLocaleLowerCase("th");
    return (!brand || item.brand === brand) &&
      (!category || item.category === category) &&
      (!query || `${item.name} ${item.brand}`.toLocaleLowerCase("th").includes(query));
  }

  function renderInventory() {
    const allItems = getInventoryRows();
    const items = allItems.filter(inventoryMatches);
    const totalStock = allItems.reduce((sum, item) => sum + item.stock, 0);
    const lowCount = allItems.filter((item) => item.stock <= 10).length;
    $("#inventory-summary").innerHTML = [
      { label: "รุ่นสินค้าที่ติดตามได้", value: fmt(allItems.length), suffix: "รุ่น", tone: "mint" },
      { label: "สต็อกรวมล่าสุด", value: fmt(totalStock), suffix: "เครื่อง / ชิ้น", tone: "blue" },
      { label: "สต็อกต่ำ (≤ 10)", value: fmt(lowCount), suffix: "รุ่นที่ควรตรวจ", tone: "amber" },
    ].map((item) => `<article class="inventory-stat ${item.tone}"><span>${escapeHtml(item.label)}</span><b>${item.value}</b><small>${escapeHtml(item.suffix)}</small></article>`).join("");
    $("#inventory-body").innerHTML = items.length
      ? items.map((item) => {
          const status = item.stock <= 10 ? ["ต่ำ", "low"] : item.stock <= 20 ? ["พอใช้", "medium"] : ["พร้อมขาย", "good"];
          return `<tr><td class="product-cell">${escapeHtml(item.name)}</td><td>${escapeHtml(item.brand)}</td><td>${escapeHtml(item.category)}</td><td class="numeric">${fmt(item.stock)}</td><td class="numeric">${money(item.price)}</td><td class="numeric">${money(item.cost)}</td><td>${escapeHtml(formatDate(item.date))}</td><td><span class="stock-pill ${status[1]}">${status[0]}</span></td></tr>`;
        }).join("")
      : '<tr><td colspan="8" class="table-empty">ไม่พบสินค้า</td></tr>';
    setText("inventory-count", `${items.length} จาก ${allItems.length} รุ่น`);
  }

  function qualityRows() {
    return state.rows.flatMap((row) => row.issues.map((issue) => ({ row, issue }))).filter(({ row, issue }) => {
      if (state.qualityFilter === "invalid") return row._status === "invalid";
      if (state.qualityFilter === "review") return row._status === "review" || (row._status === "invalid" && issue.rule.includes("ต้นทุนต่อชิ้นสูงกว่า"));
      return true;
    });
  }

  function renderQuality() {
    const invalidCount = state.rows.filter((row) => row._status === "invalid").length;
    const reviewCount = state.rows.filter((row) => row._status === "review").length;
    const goodCount = state.rows.filter((row) => row._status === "ready").length;
    const allIssues = state.rows.reduce((total, row) => total + row.issues.length, 0);
    $("#quality-summary").innerHTML = [
      { label: "รายการทั้งหมด", value: fmt(state.rows.length), note: "รายการขาย", tone: "neutral" },
      { label: "ข้อมูลปกติ", value: fmt(goodCount), note: "ผ่านกฎตรวจสอบ", tone: "good" },
      { label: "ผิดกฎ", value: fmt(invalidCount), note: "ไม่นับบางตัวชี้วัด", tone: "bad" },
      { label: "ควรตรวจสอบ", value: fmt(reviewCount), note: "ต้นทุนสูงกว่าราคาขาย", tone: "review" },
    ].map((item) => `<article class="quality-stat ${item.tone}"><span>${escapeHtml(item.label)}</span><b>${item.value}</b><small>${escapeHtml(item.note)}</small></article>`).join("");
    setText("nav-issue-count", fmt(allIssues));
    const issues = qualityRows();
    const pageCount = Math.max(1, Math.ceil(issues.length / state.pageSize));
    state.issuePage = Math.min(state.issuePage, pageCount);
    const start = (state.issuePage - 1) * state.pageSize;
    const pageIssues = issues.slice(start, start + state.pageSize);
    $("#quality-body").innerHTML = pageIssues.length
      ? pageIssues.map(({ row, issue }) => `<tr><td class="mono">${escapeHtml(row.sale_id || "—")}</td><td>${escapeHtml(formatDate(row.date))}</td><td>${escapeHtml(row.product_name || "ไม่ระบุ")}</td><td>${escapeHtml(FIELD_LABELS[issue.field] || issue.field)}</td><td class="issue-value">${escapeHtml(issue.value == null || issue.value === "" ? "ค่าว่าง" : issue.value)}</td><td>${escapeHtml(issue.rule)}</td><td class="handling-cell">${escapeHtml(issue.handling)}</td></tr>`).join("")
      : '<tr><td colspan="7" class="table-empty">ไม่มีรายการที่ตรงกับตัวกรอง</td></tr>';
    setText("quality-count", `${issues.length} จุดตรวจพบ`);
    setText("quality-page-label", issues.length ? `แสดง ${start + 1}–${Math.min(start + state.pageSize, issues.length)} จาก ${issues.length} จุด` : "ไม่มีรายการ");
    setText("quality-page-number", `${state.issuePage} / ${pageCount}`);
    $("#quality-prev").disabled = state.issuePage <= 1;
    $("#quality-next").disabled = state.issuePage >= pageCount;
  }

  function renderInsights(rows) {
    const sales = validSalesRows(rows);
    const revenueByBrand = new Map();
    const profitByBrand = new Map();
    sales.forEach((row) => {
      const revenue = row._quantity * row._price;
      const profit = row._quantity * (row._price - row._cost);
      revenueByBrand.set(row.brand, (revenueByBrand.get(row.brand) || 0) + revenue);
      profitByBrand.set(row.brand, (profitByBrand.get(row.brand) || 0) + profit);
    });
    const leaders = [...revenueByBrand.entries()].sort((a, b) => b[1] - a[1]);
    const bestProfit = [...profitByBrand.entries()].sort((a, b) => b[1] - a[1])[0];
    const stock = getInventoryRows().filter((item) => (!state.filters.brand || item.brand === state.filters.brand) && (!state.filters.category || item.category === state.filters.category));
    const lowStock = stock.filter((item) => item.stock <= 10).sort((a, b) => a.stock - b.stock);
    const cards = [
      { index: "01", label: "แบรนด์นำด้านยอดขาย", title: leaders[0]?.[0] || "ยังไม่มีข้อมูล", body: leaders[0] ? `${money(leaders[0][1])} จาก ${sales.length} รายการที่คำนวณได้` : "เลือกช่วงเวลาที่มีรายการขายเพื่อดูผล", icon: "↗", tone: "mint" },
      { index: "02", label: "แบรนด์นำด้านกำไรขั้นต้น", title: bestProfit?.[0] || "ยังไม่มีข้อมูล", body: bestProfit ? `${money(bestProfit[1])} ก่อนค่าใช้จ่ายร้าน` : "ยังไม่มีข้อมูลกำไร", icon: "✳", tone: "blue" },
      { index: "03", label: "รายการขายในช่วงนี้", title: `${fmt(sales.length)} รายการ`, body: `ยอดขายรวม ${money(sales.reduce((sum, row) => sum + row._quantity * row._price, 0))}`, icon: "▤", tone: "lavender" },
      { index: "04", label: "รุ่นสต็อกต่ำ", title: `${fmt(lowStock.length)} รุ่น`, body: lowStock.length ? lowStock.slice(0, 3).map((item) => `${item.name} (${fmt(item.stock)})`).join(" · ") : "ไม่พบรุ่นที่มีสต็อกต่ำกว่าเกณฑ์", icon: "◇", tone: "amber" },
    ];
    $("#insights-grid").innerHTML = cards.map((card) => `<article class="insight-card ${card.tone}"><div class="insight-card-top"><span>${card.index} / STORE NOTE</span><i>${card.icon}</i></div><small>${escapeHtml(card.label)}</small><h2>${escapeHtml(card.title)}</h2><p>${escapeHtml(card.body)}</p></article>`).join("");
  }

  function render() {
    if (!state.ready) return;
    renderPeriod();
    const rows = filteredRows();
    renderOverview(rows);
    renderRecords(rows);
    renderInventory();
    renderQuality();
    renderInsights(rows);
  }

  function setPage(page) {
    if (!PAGE_LABELS[page]) return;
    state.page = page;
    $$(".page-view").forEach((view) => view.classList.toggle("active", view.id === `page-${page}`));
    $$(".nav-item[data-page]").forEach((button) => button.classList.toggle("active", button.dataset.page === page));
    setText("breadcrumb-current", PAGE_LABELS[page]);
    $("#sidebar").classList.remove("open");
    $("#sidebar-backdrop").classList.remove("visible");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function exportRows() {
    const rows = filteredRows();
    const headers = ["sale_id", "date", "product_name", "brand", "category", "quantity_sold", "unit_price_baht", "unit_cost_baht", "revenue_baht", "gross_profit_baht", "stock_after_sale", "status"];
    const quote = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;
    const csvRows = rows.map((row) => {
      const revenue = row._validForSales ? row._quantity * row._price : "";
      const profit = row._validForSales ? row._quantity * (row._price - row._cost) : "";
      return [...headers.slice(0, 8).map((field) => row[field]), revenue, profit, row.stock_after_sale, row._status].map(quote).join(",");
    });
    const blob = new Blob(["\ufeff" + [headers.map(quote).join(","), ...csvRows].join("\r\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "phone_store_sales_filtered.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    showBanner(`ส่งออก CSV แล้ว ${rows.length} รายการ`, false);
    window.setTimeout(() => showBanner("", false), 3500);
  }

  function bindEvents() {
    $("#login-form").addEventListener("submit", (event) => {
      event.preventDefault();
      const username = $("#login-user").value.trim();
      const password = $("#login-password").value;
      if (username !== "admin" || password !== "12345") {
        $("#login-error").textContent = "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง";
        return;
      }
      $("#login-error").textContent = "";
      $("#login-screen").classList.add("hidden");
      $("#app-shell").classList.remove("hidden");
      render();
    });
    $(".password-toggle").addEventListener("click", () => {
      const input = $("#login-password");
      const showing = input.type === "text";
      input.type = showing ? "password" : "text";
      $(".password-toggle").textContent = showing ? "แสดง" : "ซ่อน";
      $(".password-toggle").setAttribute("aria-label", showing ? "แสดงรหัสผ่าน" : "ซ่อนรหัสผ่าน");
    });
    $("#logout-button").addEventListener("click", () => {
      $("#app-shell").classList.add("hidden");
      $("#login-screen").classList.remove("hidden");
      $("#login-password").value = "";
      $("#login-error").textContent = "";
    });
    $$("[data-page]").forEach((button) => button.addEventListener("click", () => setPage(button.dataset.page)));
    $("#menu-button").addEventListener("click", () => {
      $("#sidebar").classList.add("open");
      $("#sidebar-backdrop").classList.add("visible");
    });
    $("#sidebar-close").addEventListener("click", () => {
      $("#sidebar").classList.remove("open");
      $("#sidebar-backdrop").classList.remove("visible");
    });
    $("#sidebar-backdrop").addEventListener("click", () => {
      $("#sidebar").classList.remove("open");
      $("#sidebar-backdrop").classList.remove("visible");
    });
    bindFilters();
    $("#clear-filters").addEventListener("click", () => {
      state.filters = { from: "2025-01-01", to: "2025-03-31", brand: "", category: "", search: "" };
      state.recordPage = 1;
      updateFilterControls();
      render();
    });
    $("#empty-clear").addEventListener("click", () => $("#clear-filters").click());
    $("#top-export").addEventListener("click", exportRows);
    $("#records-export").addEventListener("click", exportRows);
    $("#featured-products").addEventListener("click", (event) => {
      const button = event.target.closest("[data-product-name]");
      if (button) openProductModal(button.dataset.productName);
    });
    $("#product-modal-close").addEventListener("click", closeProductModal);
    $("#product-modal").addEventListener("click", (event) => {
      if (event.target === $("#product-modal")) closeProductModal();
    });
    $$(".sort-button").forEach((button) => button.addEventListener("click", () => {
      const key = button.dataset.sort;
      state.sort = { key, direction: state.sort.key === key ? state.sort.direction * -1 : 1 };
      renderRecords(filteredRows());
    }));
    $("#record-page-size").addEventListener("change", (event) => {
      state.pageSize = Number(event.target.value);
      state.recordPage = 1;
      renderRecords(filteredRows());
      renderQuality();
    });
    $("#records-prev").addEventListener("click", () => {
      state.recordPage = Math.max(1, state.recordPage - 1);
      renderRecords(filteredRows());
    });
    $("#records-next").addEventListener("click", () => {
      state.recordPage += 1;
      renderRecords(filteredRows());
    });
    $("#quality-filter").addEventListener("change", (event) => {
      state.qualityFilter = event.target.value;
      state.issuePage = 1;
      renderQuality();
    });
    $("#quality-prev").addEventListener("click", () => {
      state.issuePage = Math.max(1, state.issuePage - 1);
      renderQuality();
    });
    $("#quality-next").addEventListener("click", () => {
      state.issuePage += 1;
      renderQuality();
    });
    ["brand", "category", "search"].forEach((key) => {
      const element = document.getElementById(`inventory-${key}`);
      element.addEventListener("input", () => {
        state.inventoryFilters[key] = element.value;
        renderInventory();
      });
      element.addEventListener("change", () => {
        state.inventoryFilters[key] = element.value;
        renderInventory();
      });
    });
    document.addEventListener("keydown", (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPage("overview");
        $("#filter-search").focus();
      }
      if (event.key === "Escape") {
        closeProductModal();
        $("#sidebar").classList.remove("open");
        $("#sidebar-backdrop").classList.remove("visible");
      }
    });
  }

  function initialize() {
    if (!Array.isArray(window.PHONE_STORE_ROWS) || !window.PHONE_STORE_ROWS.length) {
      showBanner("ไม่พบข้อมูลร้านค้า กรุณารัน python generate_data.py เพื่อสร้าง data.js", true);
      return;
    }
    state.rows = parseRows(window.PHONE_STORE_ROWS);
    state.ready = true;
    populateSelects();
    updateFilterControls();
    bindEvents();
    render();
  }

  initialize();
})();
