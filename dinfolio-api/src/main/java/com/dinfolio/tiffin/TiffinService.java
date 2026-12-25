package com.dinfolio.tiffin;

import com.dinfolio.auth.User;
import com.dinfolio.auth.UserRepository;
import com.dinfolio.common.DateUtil;
import com.dinfolio.sync.SyncChangeRecorder;
import com.dinfolio.sync.SyncModule;
import com.dinfolio.tiffin.dto.MonthlyTiffinResponse;
import com.dinfolio.tiffin.dto.TiffinDayDto;
import com.dinfolio.tiffin.dto.ToggleTiffinRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class TiffinService {

    private static final DateTimeFormatter TIME_FMT = DateTimeFormatter.ofPattern("HH:mm");

    private final TiffinEntryRepository tiffinEntryRepository;
    private final UserRepository userRepository;
    private final SyncChangeRecorder syncChangeRecorder;

    public TiffinService(
            TiffinEntryRepository tiffinEntryRepository,
            UserRepository userRepository,
            SyncChangeRecorder syncChangeRecorder
    ) {
        this.tiffinEntryRepository = tiffinEntryRepository;
        this.userRepository = userRepository;
        this.syncChangeRecorder = syncChangeRecorder;
    }

    @Transactional(readOnly = true)
    public MonthlyTiffinResponse getMonthlyTiffin(Long userId, String month) {
        YearMonth ym = DateUtil.parseYearMonth(month);
        LocalDate start = ym.atDay(1);
        LocalDate end = ym.atEndOfMonth();

        Map<LocalDate, TiffinEntry> entryMap = tiffinEntryRepository
                .findByUserIdAndEntryDateBetweenOrderByEntryDateAsc(userId, start, end)
                .stream()
                .collect(Collectors.toMap(TiffinEntry::getEntryDate, Function.identity()));

        BigDecimal mealRate = userRepository.findById(userId)
                .map(User::getTiffinRate)
                .orElse(BigDecimal.valueOf(70));

        List<TiffinDayDto> days = new ArrayList<>();
        int totalLunch = 0;
        int totalDinner = 0;
        int daysWithMeals = 0;
        BigDecimal estimatedBill = BigDecimal.ZERO;

        for (LocalDate d = start; !d.isAfter(end); d = d.plusDays(1)) {
            TiffinEntry entry = entryMap.get(d);
            boolean lunch = entry != null && entry.isLunchReceived();
            String lunchTime = entry != null ? entry.getLunchTime() : null;
            String lunchNote = entry != null ? entry.getLunchNote() : null;
            BigDecimal lunchPrice = lunch
                    ? (entry.getLunchPrice() != null ? entry.getLunchPrice() : mealRate)
                    : null;

            boolean dinner = entry != null && entry.isDinnerReceived();
            String dinnerTime = entry != null ? entry.getDinnerTime() : null;
            String dinnerNote = entry != null ? entry.getDinnerNote() : null;
            BigDecimal dinnerPrice = dinner
                    ? (entry.getDinnerPrice() != null ? entry.getDinnerPrice() : mealRate)
                    : null;

            if (lunch) {
                totalLunch++;
                estimatedBill = estimatedBill.add(lunchPrice);
            }
            if (dinner) {
                totalDinner++;
                estimatedBill = estimatedBill.add(dinnerPrice);
            }
            if (lunch || dinner) daysWithMeals++;

            days.add(new TiffinDayDto(d, lunch, lunchTime, lunchNote, lunchPrice, dinner, dinnerTime, dinnerNote, dinnerPrice));
        }

        int totalMeals = totalLunch + totalDinner;

        return new MonthlyTiffinResponse(
                ym.toString(),
                totalLunch,
                totalDinner,
                totalMeals,
                daysWithMeals,
                mealRate,
                estimatedBill,
                days
        );
    }

    @Transactional
    public BigDecimal updateRate(Long userId, BigDecimal rate) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        user.setTiffinRate(rate);
        user.bumpVersion();
        user = userRepository.save(user);
        syncChangeRecorder.recordUpsert(userId, SyncModule.USER_PREFERENCE, user.getId(), user.getVersion());
        return user.getTiffinRate();
    }

    @Transactional(readOnly = true)
    public byte[] exportMonthlyTiffinCsv(Long userId, String month) {
        MonthlyTiffinResponse resp = getMonthlyTiffin(userId, month);
        StringBuilder sb = new StringBuilder();
        sb.append("Date,Lunch Received,Lunch Time,Lunch Price (INR),Lunch Note,Dinner Received,Dinner Time,Dinner Price (INR),Dinner Note\n");
        for (TiffinDayDto d : resp.days()) {
            sb.append(d.date()).append(",")
              .append(d.lunchReceived() ? "Yes" : "No").append(",")
              .append(d.lunchTime() != null ? d.lunchTime() : "").append(",")
              .append(d.lunchPrice() != null ? d.lunchPrice() : "").append(",")
              .append(escapeCsv(d.lunchNote())).append(",")
              .append(d.dinnerReceived() ? "Yes" : "No").append(",")
              .append(d.dinnerTime() != null ? d.dinnerTime() : "").append(",")
              .append(d.dinnerPrice() != null ? d.dinnerPrice() : "").append(",")
              .append(escapeCsv(d.dinnerNote())).append("\n");
        }
        sb.append("\nSummary,Total Lunch,Total Dinner,Total Meals,Meal Rate (INR),Estimated Bill (INR)\n");
        sb.append(",").append(resp.totalLunch())
          .append(",").append(resp.totalDinner())
          .append(",").append(resp.totalMeals())
          .append(",").append(resp.mealRate())
          .append(",").append(resp.estimatedBill()).append("\n");
        return sb.toString().getBytes(StandardCharsets.UTF_8);
    }

    private String escapeCsv(String val) {
        if (val == null || val.isEmpty()) return "";
        String cleaned = val.replace("\"", "\"\"");
        return "\"" + cleaned + "\"";
    }

    @Transactional
    public TiffinDayDto toggleMeal(Long userId, ToggleTiffinRequest request) {
        String meal = request.mealType().trim().toUpperCase();
        if (!"LUNCH".equals(meal) && !"DINNER".equals(meal)) {
            throw new IllegalArgumentException("mealType must be LUNCH or DINNER");
        }

        TiffinEntry entry = tiffinEntryRepository
                .findByUserIdAndEntryDate(userId, request.date())
                .orElseGet(() -> new TiffinEntry(userId, request.date()));

        String nowIst = LocalTime.now(DateUtil.IST_ZONE).format(TIME_FMT);
        BigDecimal defaultRate = userRepository.findById(userId)
                .map(User::getTiffinRate)
                .orElse(BigDecimal.valueOf(70));

        if ("LUNCH".equals(meal)) {
            boolean nextState = request.received() != null ? request.received() : !entry.isLunchReceived();
            entry.setLunchReceived(nextState);
            if (nextState) {
                String timeVal = (request.time() != null && !request.time().isBlank())
                        ? request.time().trim()
                        : (entry.getLunchTime() != null ? entry.getLunchTime() : nowIst);
                entry.setLunchTime(timeVal);
                if (request.note() != null) {
                    String trimmed = request.note().trim();
                    entry.setLunchNote(trimmed.isEmpty() ? null : trimmed);
                }
                if (request.price() != null) {
                    entry.setLunchPrice(request.price());
                } else if (entry.getLunchPrice() == null) {
                    entry.setLunchPrice(defaultRate);
                }
            } else {
                entry.setLunchTime(null);
                entry.setLunchNote(null);
                entry.setLunchPrice(null);
            }
        } else {
            boolean nextState = request.received() != null ? request.received() : !entry.isDinnerReceived();
            entry.setDinnerReceived(nextState);
            if (nextState) {
                String timeVal = (request.time() != null && !request.time().isBlank())
                        ? request.time().trim()
                        : (entry.getDinnerTime() != null ? entry.getDinnerTime() : nowIst);
                entry.setDinnerTime(timeVal);
                if (request.note() != null) {
                    String trimmed = request.note().trim();
                    entry.setDinnerNote(trimmed.isEmpty() ? null : trimmed);
                }
                if (request.price() != null) {
                    entry.setDinnerPrice(request.price());
                } else if (entry.getDinnerPrice() == null) {
                    entry.setDinnerPrice(defaultRate);
                }
            } else {
                entry.setDinnerTime(null);
                entry.setDinnerNote(null);
                entry.setDinnerPrice(null);
            }
        }

        if (entry.getId() != null) {
            entry.bumpVersion();
        }
        entry = tiffinEntryRepository.save(entry);
        syncChangeRecorder.recordUpsert(userId, SyncModule.TIFFIN_ENTRY, entry.getId(), entry.getVersion());

        return new TiffinDayDto(
                entry.getEntryDate(),
                entry.isLunchReceived(),
                entry.getLunchTime(),
                entry.getLunchNote(),
                entry.getLunchPrice(),
                entry.isDinnerReceived(),
                entry.getDinnerTime(),
                entry.getDinnerNote(),
                entry.getDinnerPrice()
        );
    }
}
