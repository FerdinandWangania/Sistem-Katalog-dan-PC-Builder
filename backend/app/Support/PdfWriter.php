<?php

namespace App\Support;

use RuntimeException;

/**
 * Penulis PDF laporan keuangan tanpa dependensi eksternal.
 * Layout mengikuti ReportTemplate: kop toko (dengan logo PNG opsional),
 * judul laporan, periode, info cetak, tabel, baris total, catatan,
 * tanda tangan pembuat, footer, dan nomor halaman.
 */
final class PdfWriter
{
    private const PAGE_PORTRAIT = [595.28, 841.89];

    private const PAGE_LANDSCAPE = [841.89, 595.28];

    private const MARGIN = 36.0;

    private const BOTTOM_RESERVE = 26.0;

    private const LINE_HEIGHT = 10.5;

    private const CELL_PADDING = 4.0;

    private const BODY_SIZE = 8.5;

    private const COLOR_INK = '#171427';

    private const COLOR_MUTED = '#666178';

    private const COLOR_PRIMARY = '#7C4FF0';

    private const COLOR_BORDER = '#E9E5F3';

    private const COLOR_TOTAL = '#EDE9FE';

    private const COLOR_HEADER = '#171427';

    private const COLOR_WHITE = '#FFFFFF';

    private float $pageWidth = self::PAGE_PORTRAIT[0];

    private float $pageHeight = self::PAGE_PORTRAIT[1];

    /** @var list<string> */
    private array $buffers = [];

    private int $pageIndex = -1;

    private float $y = 0.0;

    /** @var list<array{header: string, width?: int|float, type?: string}> */
    private array $columns = [];

    /** @var list<float> */
    private array $colWidths = [];

    /** @var array{w: int, h: int, rgb: string, alpha: string}|null */
    private ?array $logo = null;

    private string $footer = '';

    private string $storeName = '';

    private string $continuationTitle = '';

    /**
     * @param  array{
     *     sheet?: string,
     *     logo_path?: string|null,
     *     store_name: string,
     *     store_contact?: string,
     *     title: string,
     *     period: string,
     *     printed_by: string,
     *     printed_at: string,
     *     meta?: string,
     *     columns: list<array{header: string, width?: int|float, type?: string}>,
     *     rows: list<list<mixed>>,
     *     totals?: list<mixed>|null,
     *     notes?: list<string>,
     *     signature?: array{label: string, name: string, role?: string}|null,
     *     footer?: string
     * }  $document
     */
    public static function buildReport(array $document): string
    {
        return (new self)->render($document);
    }

    /**
     * @param  array<string, mixed>  $document
     */
    private function render(array $document): string
    {
        $columns = array_values($document['columns'] ?? []);

        if ($columns === []) {
            throw new RuntimeException('PDF membutuhkan minimal satu kolom.');
        }

        $this->columns = $columns;
        $landscape = count($columns) > 3;
        [$this->pageWidth, $this->pageHeight] = $landscape ? self::PAGE_LANDSCAPE : self::PAGE_PORTRAIT;
        $this->assignColumnWidths();

        $logoPath = (string) ($document['logo_path'] ?? '');
        $this->logo = $logoPath !== '' ? self::loadPng($logoPath) : null;
        $this->footer = (string) ($document['footer'] ?? '');
        $this->storeName = (string) ($document['store_name'] ?? '');
        $this->continuationTitle = trim((string) ($document['title'] ?? ''));

        $this->startPage(true);
        $top = self::MARGIN;

        if ($this->logo !== null) {
            $logoHeight = 26.0;
            $logoWidth = $logoHeight * ($this->logo['w'] / max(1, $this->logo['h']));
            $this->drawImage(self::MARGIN, $top, $logoWidth, $logoHeight);
            $top += $logoHeight + 8.0;
        }

        $contentWidth = $this->contentWidth();

        $this->drawText((string) ($document['store_name'] ?? ''), self::MARGIN, $top, 15.0, true, self::COLOR_INK);
        $top += 19.0;

        $contact = (string) ($document['store_contact'] ?? '');

        if ($contact !== '') {
            $this->drawText($contact, self::MARGIN, $top, self::BODY_SIZE, false, self::COLOR_MUTED);
            $top += 12.0;
        }

        $this->drawText((string) ($document['title'] ?? ''), self::MARGIN, $top, 12.0, true, self::COLOR_PRIMARY);
        $top += 17.0;

        $this->drawText('Periode '.($document['period'] ?? ''), self::MARGIN, $top, 9.5, true, self::COLOR_INK);
        $top += 12.0;

        $this->drawText(
            'Dicetak oleh: '.($document['printed_by'] ?? '').' · '.($document['printed_at'] ?? ''),
            self::MARGIN,
            $top,
            self::BODY_SIZE,
            false,
            self::COLOR_MUTED,
        );
        $top += 12.0;

        $meta = (string) ($document['meta'] ?? '');

        if ($meta !== '') {
            foreach ($this->wrapText($meta, $contentWidth, self::BODY_SIZE, false) as $line) {
                $this->drawEncodedText($line, self::MARGIN, $top, self::BODY_SIZE, false, self::COLOR_MUTED);
                $top += self::LINE_HEIGHT;
            }
        }

        $this->y = $top + 8.0;
        $this->drawTableHeader();

        foreach ((array) ($document['rows'] ?? []) as $row) {
            $this->drawDataRow(is_array($row) ? array_values($row) : [], false);
        }

        if (($document['totals'] ?? null) !== null) {
            $this->drawDataRow(array_values((array) $document['totals']), true);
        }

        $this->y += 10.0;
        $notes = array_values(array_filter(
            (array) ($document['notes'] ?? []),
            static fn (mixed $note): bool => is_string($note) && $note !== '',
        ));

        foreach ($notes as $note) {
            foreach ($this->wrapText($note, $contentWidth, 8.0, false) as $line) {
                $this->ensureSpace(self::LINE_HEIGHT);
                $this->drawEncodedText($line, self::MARGIN, $this->y, 8.0, false, self::COLOR_MUTED);
                $this->y += self::LINE_HEIGHT;
            }
        }

        $signature = $document['signature'] ?? null;

        if (is_array($signature)) {
            $this->ensureSpace(52.0);
            $this->y += 10.0;
            $this->drawText((string) ($signature['label'] ?? 'Dibuat oleh,'), self::MARGIN, $this->y, 9.0, false, self::COLOR_INK);
            $this->y += 18.0;
            $this->drawText((string) ($signature['name'] ?? ''), self::MARGIN, $this->y, 9.5, true, self::COLOR_INK);
            $this->y += 12.0;

            if (($signature['role'] ?? '') !== '') {
                $this->drawText((string) $signature['role'], self::MARGIN, $this->y, self::BODY_SIZE, false, self::COLOR_MUTED);
                $this->y += 11.0;
            }
        }

        $this->drawFooters();

        return $this->assemble();
    }

    private function assignColumnWidths(): void
    {
        $weights = array_map(
            static fn (array $column): float => max(1.0, (float) ($column['width'] ?? 18)),
            $this->columns,
        );
        $totalWeight = array_sum($weights);
        $available = $this->contentWidth();
        $this->colWidths = array_map(
            static fn (float $weight): float => $weight / $totalWeight * $available,
            $weights,
        );
    }

    private function contentWidth(): float
    {
        return $this->pageWidth - (2 * self::MARGIN);
    }

    private function cellX(int $index): float
    {
        $x = self::MARGIN;

        for ($i = 0; $i < $index; $i++) {
            $x += $this->colWidths[$i];
        }

        return $x;
    }

    private function startPage(bool $first = false): void
    {
        $this->buffers[] = '';
        $this->pageIndex = count($this->buffers) - 1;

        if ($first) {
            $this->y = self::MARGIN;

            return;
        }

        $top = self::MARGIN;
        $this->drawText($this->storeName, self::MARGIN, $top, self::BODY_SIZE, true, self::COLOR_INK);
        $this->drawText($this->continuationTitle, self::MARGIN, $top, self::BODY_SIZE, true, self::COLOR_PRIMARY, 'right', $this->contentWidth());
        $top += 11.0;
        $this->strokeLine(self::MARGIN, $top, $this->pageWidth - self::MARGIN, $top, self::COLOR_BORDER, 0.6);
        $this->y = $top + 8.0;
    }

    private function bottomLimit(): float
    {
        return $this->pageHeight - self::MARGIN - self::BOTTOM_RESERVE;
    }

    private function ensureSpace(float $height): void
    {
        if ($this->y + $height > $this->bottomLimit()) {
            $this->startPage(false);
        }
    }

    private function drawTableHeader(): void
    {
        $this->drawHeaderRow(
            array_map(static fn (array $column): string => (string) $column['header'], $this->columns),
        );
    }

    /**
     * @param  list<mixed>  $cells
     */
    private function drawDataRow(array $cells, bool $total): void
    {
        $cellBold = [];
        $cellLines = [];
        $maxLines = 1;

        foreach ($this->columns as $index => $column) {
            $type = (string) ($column['type'] ?? 'text');
            $cell = $cells[$index] ?? null;
            $emphasis = $total;

            if (is_array($cell) && array_key_exists('value', $cell)) {
                $type = (string) ($cell['type'] ?? $type);
                $emphasis = $emphasis || ! empty($cell['emphasis']);
                $cell = $cell['value'];
            }

            $text = $this->formatCell($cell, $type);
            $innerWidth = max(8.0, $this->colWidths[$index] - (2 * self::CELL_PADDING));
            $cellLines[$index] = $this->wrapText($text, $innerWidth, self::BODY_SIZE, $emphasis);
            $cellBold[$index] = $emphasis;
            $maxLines = max($maxLines, count($cellLines[$index]));
        }

        $height = max(20.0, ($maxLines * self::LINE_HEIGHT) + 7.0);

        if ($this->y + $height > $this->bottomLimit()) {
            $this->startPage(false);
            $this->drawTableHeader();
        }

        $tableWidth = $this->contentWidth();
        $rowTop = $this->y;

        if ($total) {
            $this->fillRect(self::MARGIN, $rowTop, $tableWidth, $height, self::COLOR_TOTAL);
        }

        foreach ($this->columns as $index => $column) {
            $align = in_array($column['type'] ?? 'text', ['currency', 'integer', 'percent'], true) ? 'right' : 'left';
            $cellX = $this->cellX($index);
            $innerWidth = $this->colWidths[$index] - (2 * self::CELL_PADDING);
            $lineIndex = 0;

            foreach ($cellLines[$index] as $line) {
                $lineTop = $rowTop + 4.5 + ($lineIndex * self::LINE_HEIGHT);
                $this->drawEncodedText($line, $cellX + self::CELL_PADDING, $lineTop, self::BODY_SIZE, $cellBold[$index], self::COLOR_INK, $align, $innerWidth);
                $lineIndex++;
            }
        }

        $this->strokeLine(self::MARGIN, $rowTop + $height, self::MARGIN + $tableWidth, $rowTop + $height, self::COLOR_BORDER, 0.5);

        foreach ($this->colWidths as $index => $width) {
            $x = $this->cellX($index);
            $this->strokeLine($x, $rowTop, $x, $rowTop + $height, self::COLOR_BORDER, 0.5);
        }

        $this->strokeLine(self::MARGIN + $tableWidth, $rowTop, self::MARGIN + $tableWidth, $rowTop + $height, self::COLOR_BORDER, 0.5);
        $this->y = $rowTop + $height;
    }

    /**
     * @param  list<mixed>  $cells
     */
    private function drawHeaderRow(array $cells): void
    {
        $linesByCell = [];
        $maxLines = 1;

        foreach ($this->columns as $index => $column) {
            $innerWidth = max(8.0, $this->colWidths[$index] - (2 * self::CELL_PADDING));
            $lines = $this->wrapText((string) ($cells[$index] ?? ''), $innerWidth, self::BODY_SIZE, true);
            $linesByCell[$index] = $lines;
            $maxLines = max($maxLines, count($lines));
        }

        $height = max(20.0, ($maxLines * self::LINE_HEIGHT) + 7.0);

        if ($this->y + $height > $this->bottomLimit()) {
            $this->startPage(false);
        }

        $rowTop = $this->y;
        $this->fillRect(self::MARGIN, $rowTop, $this->contentWidth(), $height, self::COLOR_HEADER);

        foreach ($this->columns as $index => $column) {
            $align = in_array($column['type'] ?? 'text', ['currency', 'integer', 'percent'], true) ? 'right' : 'left';
            $cellX = $this->cellX($index);
            $innerWidth = $this->colWidths[$index] - (2 * self::CELL_PADDING);
            $lineIndex = 0;

            foreach ($linesByCell[$index] as $line) {
                $lineTop = $rowTop + 4.5 + ($lineIndex * self::LINE_HEIGHT);
                $this->drawEncodedText($line, $cellX + self::CELL_PADDING, $lineTop, self::BODY_SIZE, true, self::COLOR_WHITE, $align, $innerWidth);
                $lineIndex++;
            }
        }

        $this->y = $rowTop + $height;
    }

    private function formatCell(mixed $value, string $type): string
    {
        if ($value === null || $value === '') {
            return '';
        }

        if ($type === 'currency') {
            $number = (float) $value;

            return ($number < 0 ? '-' : '').'Rp '.number_format(abs($number), 0, ',', '.');
        }

        if ($type === 'integer') {
            return number_format((float) $value, 0, ',', '.');
        }

        if ($type === 'percent') {
            $formatted = rtrim(rtrim(number_format((float) $value, 2, ',', '.'), '0'), ',');

            return $formatted.'%';
        }

        if ($type === 'date') {
            $text = (string) $value;

            if (preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $text, $matches) === 1) {
                return "{$matches[3]}/{$matches[2]}/{$matches[1]}";
            }

            return $text;
        }

        return (string) $value;
    }

    /**
     * @return list<string> baris ter-encode Windows-1252
     */
    private function wrapText(string $text, float $maxWidth, float $size, bool $bold = false): array
    {
        $encoded = trim($this->encode($text));

        if ($encoded === '') {
            return [''];
        }

        $words = preg_split('/\s+/', $encoded) ?: [];
        $lines = [];
        $current = '';

        foreach ($words as $word) {
            $candidate = $current === '' ? $word : $current.' '.$word;

            if ($this->encodedWidth($candidate, $size, $bold) <= $maxWidth) {
                $current = $candidate;

                continue;
            }

            if ($current !== '') {
                $lines[] = $current;
                $current = '';
            }

            if ($this->encodedWidth($word, $size, $bold) <= $maxWidth) {
                $current = $word;

                continue;
            }

            $chunk = '';
            $characters = str_split($word);

            foreach ($characters as $character) {
                if ($chunk !== '' && $this->encodedWidth($chunk.$character, $size, $bold) > $maxWidth) {
                    $lines[] = $chunk;
                    $chunk = '';
                }

                $chunk .= $character;
            }

            $current = $chunk;
        }

        if ($current !== '') {
            $lines[] = $current;
        }

        return $lines === [] ? [''] : $lines;
    }

    private function encode(string $text): string
    {
        $converted = @iconv('UTF-8', 'Windows-1252//TRANSLIT//IGNORE', $text);

        if ($converted === false) {
            $converted = preg_replace('/[^\x20-\x7E]/', '?', $text) ?? '';
        }

        return $converted;
    }

    private function encodedWidth(string $encoded, float $size, bool $bold = false): float
    {
        return strlen($encoded) * $size * ($bold ? 0.55 : 0.52);
    }

    private function drawText(
        string $text,
        float $x,
        float $yTop,
        float $size,
        bool $bold,
        string $color,
        string $align = 'left',
        float $alignWidth = 0.0,
    ): void {
        $this->drawEncodedText($this->encode($text), $x, $yTop, $size, $bold, $color, $align, $alignWidth);
    }

    private function drawEncodedText(
        string $encoded,
        float $x,
        float $yTop,
        float $size,
        bool $bold,
        string $color,
        string $align = 'left',
        float $alignWidth = 0.0,
    ): void {
        if ($encoded === '') {
            return;
        }

        $width = $this->encodedWidth($encoded, $size, $bold);

        if ($align === 'right') {
            $x += $alignWidth - $width;
        } elseif ($align === 'center') {
            $x += ($alignWidth - $width) / 2;
        }

        $baseline = $this->pageHeight - $yTop - $size;

        $this->buffers[$this->pageIndex] .= sprintf(
            "BT /%s %.2F Tf %s 1 0 0 1 %.2F %.2F Tm (%s) Tj ET\n",
            $bold ? 'F2' : 'F1',
            $size,
            $this->fillColor($color),
            $x,
            $baseline,
            self::escapePdf($encoded),
        );
    }

    private function drawImage(float $x, float $yTop, float $width, float $height): void
    {
        $pdfY = $this->pageHeight - $yTop - $height;
        $this->buffers[$this->pageIndex] .= sprintf(
            "q %.2F 0 0 %.2F %.2F %.2F cm /Im1 Do Q\n",
            $width,
            $height,
            $x,
            $pdfY,
        );
    }

    private function fillRect(float $x, float $yTop, float $width, float $height, string $color): void
    {
        $pdfY = $this->pageHeight - $yTop - $height;
        $this->buffers[$this->pageIndex] .= sprintf(
            "%s %.2F %.2F %.2F %.2F re f\n",
            $this->fillColor($color),
            $x,
            $pdfY,
            $width,
            $height,
        );
    }

    private function strokeLine(float $x1, float $yTop1, float $x2, float $yTop2, string $color, float $width = 0.5): void
    {
        $this->buffers[$this->pageIndex] .= sprintf(
            "%s %.2F w %.2F %.2F m %.2F %.2F l S\n",
            $this->strokeColor($color),
            $width,
            $x1,
            $this->pageHeight - $yTop1,
            $x2,
            $this->pageHeight - $yTop2,
        );
    }

    private function fillColor(string $hex): string
    {
        [$r, $g, $b] = self::hexToRgb($hex);

        return sprintf('%.3F %.3F %.3F rg', $r, $g, $b);
    }

    private function strokeColor(string $hex): string
    {
        [$r, $g, $b] = self::hexToRgb($hex);

        return sprintf('%.3F %.3F %.3F RG', $r, $g, $b);
    }

    /**
     * @return array{0: float, 1: float, 2: float}
     */
    private static function hexToRgb(string $hex): array
    {
        $hex = ltrim($hex, '#');
        $value = hexdec(strlen($hex) === 3 ? $hex[0].$hex[0].$hex[1].$hex[1].$hex[2].$hex[2] : $hex);

        return [
            (($value >> 16) & 0xFF) / 255,
            (($value >> 8) & 0xFF) / 255,
            ($value & 0xFF) / 255,
        ];
    }

    private static function escapePdf(string $encoded): string
    {
        return str_replace(['\\', '(', ')', "\r", "\n"], ['\\\\', '\\(', '\\)', ' ', ' '], $encoded);
    }

    private function drawFooters(): void
    {
        $total = count($this->buffers);
        $yTop = $this->pageHeight - 26.0;

        for ($i = 0; $i < $total; $i++) {
            $this->pageIndex = $i;

            if ($this->footer !== '') {
                $this->drawText($this->footer, self::MARGIN, $yTop, 7.5, false, self::COLOR_MUTED);
            }

            $this->drawText('Halaman '.($i + 1).' dari '.$total, self::MARGIN, $yTop, 7.5, false, self::COLOR_MUTED, 'right', $this->contentWidth());
        }
    }

    private function assemble(): string
    {
        $objects = [];
        $objects[1] = '<< /Type /Catalog /Pages 2 0 R >>';
        $objects[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
        $objects[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';

        $nextId = 5;
        $xObject = '';

        if ($this->logo !== null) {
            $imageId = $nextId++;
            $maskId = $nextId++;
            $image = $this->logo;

            $objects[$imageId] = '<< /Type /XObject /Subtype /Image /Width '.$image['w'].' /Height '.$image['h']
                .' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /SMask '.$maskId.' 0 R /Length '
                .strlen($image['rgb'])." >>\nstream\n".$image['rgb']."\nendstream";
            $objects[$maskId] = '<< /Type /XObject /Subtype /Image /Width '.$image['w'].' /Height '.$image['h']
                .' /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /FlateDecode /Length '
                .strlen($image['alpha'])." >>\nstream\n".$image['alpha']."\nendstream";
            $xObject = ' /XObject << /Im1 '.$imageId.' 0 R >>';
        }

        $total = count($this->buffers);
        $pageIds = [];

        foreach ($this->buffers as $content) {
            $pageId = $nextId++;
            $contentId = $nextId++;
            $pageIds[] = $pageId.' 0 R';

            $objects[$pageId] = '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '.sprintf('%.2F %.2F', $this->pageWidth, $this->pageHeight).']'
                .' /Resources << /Font << /F1 3 0 R /F2 4 0 R >>'.$xObject.' >> /Contents '.$contentId.' 0 R >>';
            $objects[$contentId] = '<< /Length '.strlen($content)." >>\nstream\n".$content."\nendstream";
        }

        $objects[2] = '<< /Type /Pages /Kids ['.implode(' ', $pageIds).'] /Count '.$total.' >>';
        ksort($objects);

        $pdf = "%PDF-1.4\n%\xE2\xE3\xCF\xD3\n";
        $offsets = [];

        foreach ($objects as $id => $body) {
            $offsets[$id] = strlen($pdf);
            $pdf .= $id." 0 obj\n".$body."\nendobj\n";
        }

        $xrefPosition = strlen($pdf);
        $size = max(array_keys($objects)) + 1;
        $pdf .= "xref\n0 ".$size."\n0000000000 65535 f \n";

        for ($id = 1; $id < $size; $id++) {
            $pdf .= isset($offsets[$id])
                ? sprintf("%010d 00000 n \n", $offsets[$id])
                : "0000000000 65535 f \n";
        }

        $pdf .= "trailer\n<< /Size ".$size." /Root 1 0 R >>\nstartxref\n".$xrefPosition."\n%%EOF\n";

        return $pdf;
    }

    /**
     * Baca PNG 8-bit RGB/RGBA non-interlaced menjadi stream RGB + alpha terkompresi.
     *
     * @return array{w: int, h: int, rgb: string, alpha: string}|null
     */
    private static function loadPng(string $path): ?array
    {
        if ($path === '' || ! is_file($path) || ! is_readable($path)) {
            return null;
        }

        $data = @file_get_contents($path);

        if (! is_string($data) || substr($data, 0, 8) !== "\x89PNG\r\n\x1a\n") {
            return null;
        }

        $position = 8;
        $header = null;
        $idat = '';
        $length = strlen($data);

        while ($position + 8 <= $length) {
            $chunkLength = unpack('N', substr($data, $position, 4))[1];
            $type = substr($data, $position + 4, 4);
            $chunk = substr($data, $position + 8, $chunkLength);
            $position += 12 + $chunkLength;

            if ($type === 'IHDR') {
                $header = unpack('Nw/Nh/Cbitdepth/Ccolortype/Ccompression/Cfilter/Cinterlace', $chunk);
            } elseif ($type === 'IDAT') {
                $idat .= $chunk;
            } elseif ($type === 'IEND') {
                break;
            }
        }

        if (! is_array($header) || $header['bitdepth'] !== 8 || ! in_array($header['colortype'], [2, 6], true) || $header['interlace'] !== 0) {
            return null;
        }

        $width = (int) $header['w'];
        $height = (int) $header['h'];

        if ($width < 1 || $height < 1 || $width > 4000 || $height > 4000) {
            return null;
        }

        $channels = $header['colortype'] === 6 ? 4 : 3;
        $stride = $width * $channels;
        $raw = @gzuncompress($idat);

        if ($raw === false) {
            $raw = @gzinflate($idat);
        }

        if ($raw === false || strlen($raw) < ($stride + 1) * $height) {
            return null;
        }

        $previous = str_repeat("\0", $stride);
        $rgb = '';
        $alpha = '';
        $offset = 0;

        for ($row = 0; $row < $height; $row++) {
            $filter = ord($raw[$offset]);
            $offset++;
            $line = substr($raw, $offset, $stride);
            $offset += $stride;
            $reconstructed = '';

            for ($i = 0; $i < $stride; $i++) {
                $value = ord($line[$i]);
                $left = $i >= $channels ? ord($reconstructed[$i - $channels]) : 0;
                $up = ord($previous[$i]);
                $upLeft = $i >= $channels ? ord($previous[$i - $channels]) : 0;

                $decoded = match ($filter) {
                    0 => $value,
                    1 => ($value + $left) & 0xFF,
                    2 => ($value + $up) & 0xFF,
                    3 => ($value + intdiv($left + $up, 2)) & 0xFF,
                    4 => ($value + self::paeth($left, $up, $upLeft)) & 0xFF,
                    default => $value,
                };

                $reconstructed .= chr($decoded);
            }

            $previous = $reconstructed;

            if ($channels === 4) {
                for ($i = 0; $i < $stride; $i += 4) {
                    $rgb .= $reconstructed[$i].$reconstructed[$i + 1].$reconstructed[$i + 2];
                    $alpha .= $reconstructed[$i + 3];
                }
            } else {
                $rgb .= $reconstructed;
                $alpha .= str_repeat("\xFF", $width);
            }
        }

        $compressedRgb = gzcompress($rgb, 6);
        $compressedAlpha = gzcompress($alpha, 6);

        if ($compressedRgb === false || $compressedAlpha === false) {
            return null;
        }

        return [
            'w' => $width,
            'h' => $height,
            'rgb' => $compressedRgb,
            'alpha' => $compressedAlpha,
        ];
    }

    private static function paeth(int $a, int $b, int $c): int
    {
        $p = $a + $b - $c;
        $pa = abs($p - $a);
        $pb = abs($p - $b);
        $pc = abs($p - $c);

        if ($pa <= $pb && $pa <= $pc) {
            return $a;
        }

        return $pb <= $pc ? $b : $c;
    }
}
