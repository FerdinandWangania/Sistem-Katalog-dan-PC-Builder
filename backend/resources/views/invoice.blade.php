<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8">
<style>
    @page { margin: 40px 36px; }
    * { box-sizing: border-box; }
    body {
        font-family: 'DejaVu Sans', sans-serif;
        color: #1a1a2e;
        font-size: 12px;
        line-height: 1.5;
        margin: 0;
    }
    .top { display: table; width: 100%; margin-bottom: 28px; }
    .brand { display: table-cell; vertical-align: top; }
    .brand .store { font-size: 22px; font-weight: 800; color: #1a1a2e; letter-spacing: 0.5px; }
    .brand .logo { display: block; width: 174px; height: 36px; }
    .brand .tagline { font-size: 10px; color: #6b7280; margin-top: 2px; }
    .title { display: table-cell; text-align: right; vertical-align: top; }
    .title h1 { font-size: 30px; font-weight: 800; color: #7c4ff0; margin: 0; letter-spacing: 2px; }
    .title .status { display: inline-block; margin-top: 6px; padding: 4px 12px; border-radius: 999px; background: #eaf7ef; color: #15803d; font-size: 10px; font-weight: 700; }
    .rule { border-top: 2px solid #1a1a2e; margin: 16px 0 24px; }
    .cols { display: table; width: 100%; margin-bottom: 24px; }
    .col { display: table-cell; vertical-align: top; width: 50%; }
    .col h2 { font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 1px; color: #9ca3af; margin: 0 0 8px; }
    .col p { margin: 0 0 3px; }
    .col .big { font-size: 13px; font-weight: 700; }
    table.items { width: 100%; border-collapse: collapse; margin-bottom: 16px; }
    table.items thead th {
        text-align: left; font-size: 9px; text-transform: uppercase; letter-spacing: 1px;
        color: #6b7280; border-bottom: 1px solid #e5e7eb; padding: 8px 10px;
    }
    table.items tbody td { padding: 9px 10px; border-bottom: 1px solid #f3f4f6; vertical-align: top; }
    table.items .name { font-weight: 700; }
    table.items .meta { color: #6b7280; font-size: 10px; }
    td.num { text-align: right; white-space: nowrap; }
    .totals { width: 260px; margin-left: auto; }
    .totals .row { display: table; width: 100%; padding: 4px 0; }
    .totals .cell { display: table-cell; }
    .totals .cell:last-child { text-align: right; font-weight: 700; white-space: nowrap; }
    .totals .grand { border-top: 2px solid #1a1a2e; margin-top: 8px; padding-top: 8px; }
    .totals .grand .cell { font-size: 14px; font-weight: 800; }
    .payinfo { margin-top: 26px; padding: 12px 14px; background: #f9fafb; border-radius: 8px; }
    .payinfo p { margin: 0 0 3px; }
    .signature { margin-top: 36px; text-align: right; }
    .sig-label { font-size: 11px; margin: 0 0 2px; }
    .sig-img { height: 70px; margin: 6px 0; }
    .sig-spacer { height: 70px; }
    .sig-name { font-weight: 700; font-size: 12px; margin: 0; }
    .sig-line { width: 220px; border-bottom: 1px solid #1a1a2e; margin: 4px 0 0 auto; }
    .sig-title { font-size: 10px; color: #6b7280; margin: 4px 0 0; }
    .foot { margin-top: 34px; border-top: 1px solid #e5e7eb; padding-top: 12px; font-size: 10px; color: #9ca3af; text-align: center; }
</style>
</head>
<body>

@php
    $paidAt = $payment?->paid_at ?? $order->updated_at ?? $order->created_at;
    $methodLabels = [
        'bank_transfer' => 'Transfer Bank / Virtual Account',
        'qris' => 'QRIS',
        'credit_card' => 'Kartu Kredit',
    ];
    $method = $methodLabels[$order->payment_method ?? ''] ?? ($order->payment_method ?? '-');
    $fmt = fn ($v) => 'Rp '.number_format((float) $v, 0, ',', '.');
@endphp

<div class="top">
    <div class="brand">
        @if (!empty($logo))
            <img src="{{ $logo }}" alt="BuildWise" class="logo">
        @else
            <div class="store">{{ $store['store_name'] ?? 'BuildWise PC Store' }}</div>
        @endif
        <div class="tagline">Sistem Katalog &amp; PC Builder</div>
    </div>
    <div class="title">
        <h1>INVOICE</h1>
        <span class="status">LUNAS</span>
    </div>
</div>

<div class="rule"></div>

<div class="cols">
    <div class="col">
        <h2>Ditagihkan Kepada</h2>
        <p class="big">{{ $invoice->user_name ?: ($order->user?->name ?? 'Pembeli') }}</p>
        @if ($invoice->user_email)
            <p>{{ $invoice->user_email }}</p>
        @endif
        <p style="margin-top:8px;">{{ $order->shipping_address ?? '-' }}</p>
    </div>
    <div class="col" style="text-align:right;">
        <h2>Detail Invoice</h2>
        <p><strong>No. Invoice:</strong> {{ $invoice->invoice_number }}</p>
        <p><strong>No. Pesanan:</strong> {{ $order->order_number }}</p>
        <p><strong>Tanggal:</strong> {{ \Illuminate\Support\Carbon::parse($invoice->created_at ?? now())->translatedFormat('d F Y') }}</p>
    </div>
</div>

<table class="items">
    <thead>
        <tr>
            <th style="width:46%;">Produk</th>
            <th style="width:12%;" class="num">Qty</th>
            <th style="width:22%;" class="num">Harga Satuan</th>
            <th style="width:20%;" class="num">Subtotal</th>
        </tr>
    </thead>
    <tbody>
        @foreach ($order->items as $item)
            @php $line = ((float) $item->price_snapshot) * ((int) $item->qty); @endphp
            <tr>
                <td>
                    <div class="name">{{ $item->product?->name ?? $item->build_name ?? 'Produk' }}</div>
                    @if ($item->build_name)
                        <div class="meta">Rakitan: {{ $item->build_name }}</div>
                    @endif
                </td>
                <td class="num">{{ $item->qty }}</td>
                <td class="num">{{ $fmt($item->price_snapshot) }}</td>
                <td class="num">{{ $fmt($line) }}</td>
            </tr>
        @endforeach
    </tbody>
</table>

<div class="totals">
    <div class="row"><div class="cell">Subtotal</div><div class="cell">{{ $fmt($order->subtotal) }}</div></div>
    @if ((float) $order->discount_amount > 0)
        <div class="row"><div class="cell">Diskon</div><div class="cell">- {{ $fmt($order->discount_amount) }}</div></div>
    @endif
    <div class="row"><div class="cell">Ongkos Kirim</div><div class="cell">{{ $fmt($order->shipping_fee) }}</div></div>
    @if ((float) $order->service_fee > 0)
        <div class="row"><div class="cell">Biaya Layanan</div><div class="cell">{{ $fmt($order->service_fee) }}</div></div>
    @endif
    <div class="row grand"><div class="cell">Total</div><div class="cell">{{ $fmt($order->total_amount) }}</div></div>
</div>

<div class="payinfo">
    <p><strong>Metode Pembayaran:</strong> {{ $method }}</p>
    <p><strong>Tanggal Pembayaran:</strong> {{ \Illuminate\Support\Carbon::parse($paidAt)->translatedFormat('d F Y, H:i') }}</p>
    <p><strong>Status:</strong> Lunas</p>
</div>

<div class="signature">
    <p class="sig-label">Hormat kami,</p>
    @if ($signature)
        <img src="{{ $signature }}" class="sig-img" alt="Tanda Tangan">
    @else
        <div class="sig-spacer"></div>
    @endif
    <p class="sig-name">{{ $store['store_name'] ?? 'BuildWise PC Store' }}</p>
    <div class="sig-line"></div>
    <p class="sig-title">Penanggung Jawab Toko</p>
</div>

<div class="foot">
    {{ $store['store_name'] ?? 'BuildWise PC Store' }} &middot; {{ $store['store_address'] ?? '' }}
    @if (!empty($store['store_phone']))
        &middot; {{ $store['store_phone'] }}
    @endif
    @if (!empty($store['store_email']))
        &middot; {{ $store['store_email'] }}
    @endif
    <br>Invoice ini diterbitkan secara elektronik dan sah tanpa tanda tangan basah.
</div>

</body>
</html>
